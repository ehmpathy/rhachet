#!/usr/bin/env bash
######################################################################
# .what = probe what can confine a run's disk writes on this box, no root
#
# .why  = `iron.disk.size` counts one dir, so a run must not write past it
#         (F80). three candidates claim to enforce that; this says which
#         work here, what each lets through, and what each costs per run
#
# usage:
#   rhx mech.disk.probe
#   rhx mech.disk.probe --runs 50
#
# guarantee:
#   - writes only under .temp/mech.disk.probe.<pid>/, removed at exit
#   - no root, no install; an absent tool is reported, never fetched
#   - exit 0 = the probe ran, whatever it found; exit 2 = bad input
######################################################################
set -euo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

RUNS=50
while [[ $# -gt 0 ]]; do
  case "$1" in
    --runs) RUNS="${2:-}"; shift 2 ;;
    --repo | --role | --skill) shift; [[ "${1:-}" != --* && -n "${1:-}" ]] && shift ;;
    --help | -h)
      sed -n '2,17p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown argument: $1" >&2
      echo "   hint: rhx mech.disk.probe --help" >&2
      exit 2
      ;;
  esac
done
[[ "$RUNS" =~ ^[1-9][0-9]*$ ]] || { echo "✋ ConstraintError: --runs must be a whole number above 0" >&2; exit 2; }

REPO_ROOT="$(git rev-parse --show-toplevel)"
cd "$REPO_ROOT"
WORK="$REPO_ROOT/.temp/mech.disk.probe.$$"
OWN="$WORK/own"
ELSE="$WORK/elsewhere"
mkdir -p "$OWN" "$ELSE"
trap 'rm -rf -- "$WORK"' EXIT

echo "🔬 mech.disk.probe"
echo "   ├─ kernel = $(uname -r)"
echo "   ├─ lsm = $(cat /sys/kernel/security/lsm)"
echo "   ├─ userns restricted by apparmor = $(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null || echo absent)"
echo "   ├─ setpriv = $(setpriv --version 2>/dev/null || echo absent) · landlock flag = $(setpriv --help 2>/dev/null | grep -c landlock || true)"
echo "   │"

# the acts each confined run attempts; prints ok or denied for each
cat > "$WORK/acts.sh" <<'EOF'
own="$1"; else="$2"
try() { local name="$1"; shift; if "$@" > /dev/null 2>&1; then echo "$name=ok"; else echo "$name=denied"; fi; }
try write.own bash -c "echo a > '$own/f'"
try write.elsewhere bash -c "echo a > '$else/f'"
try append.elsewhere bash -c "echo a >> '$else/victim'"
try truncate.elsewhere truncate -s 0 "$else/victim"
try remove.elsewhere rm -f "$else/victim"
try move.out mv "$own/f" "$else/f"
try read.elsewhere cat /etc/hostname
try git.read git status --short --untracked-files=no
try node.runs node -e 'process.exit(0)'
setsid bash -c "echo a > '$else/detached'" > /dev/null 2>&1 &
wait
[ -e "$else/detached" ] && echo "detached.write.elsewhere=ok" || echo "detached.write.elsewhere=denied"
exit 0
EOF

# run the acts under one candidate, then time it
report() {
  local name="$1"; shift
  echo seed > "$ELSE/victim"; rm -f "$ELSE/f" "$ELSE/detached" "$OWN/f"
  echo "   ├─ $name"
  local out
  if ! out="$("$@" bash "$WORK/acts.sh" "$OWN" "$ELSE" 2>"$WORK/err")"; then
    echo "   │  └─ does not start here = $(head -c 300 "$WORK/err" | tr '\n' ' ')"
    return 0
  fi
  while IFS= read -r line; do
    case "$line" in *=ok | *=denied) echo "   │  ├─ ${line/=/ = }" ;; esac
  done <<< "$out"
  local began ended
  began=$(date +%s%N)
  for _ in $(seq "$RUNS"); do "$@" true > /dev/null 2>&1 || true; done
  ended=$(date +%s%N)
  echo "   │  └─ cost = $(( (ended - began) / RUNS / 1000 )) us per start, over $RUNS"
}

# landlock, via a small helper compiled here
cat > "$WORK/confine.c" <<'EOF'
#define _GNU_SOURCE
#include <fcntl.h>
#include <linux/landlock.h>
#include <stdio.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/stat.h>
#include <sys/syscall.h>
#include <unistd.h>
#ifndef LANDLOCK_ACCESS_FS_TRUNCATE
#define LANDLOCK_ACCESS_FS_TRUNCATE (1ULL << 14)
#endif
#define FILE_W (LANDLOCK_ACCESS_FS_WRITE_FILE | LANDLOCK_ACCESS_FS_TRUNCATE)
#define DIR_W (FILE_W | LANDLOCK_ACCESS_FS_REMOVE_DIR | LANDLOCK_ACCESS_FS_REMOVE_FILE | \
  LANDLOCK_ACCESS_FS_MAKE_CHAR | LANDLOCK_ACCESS_FS_MAKE_DIR | LANDLOCK_ACCESS_FS_MAKE_REG | \
  LANDLOCK_ACCESS_FS_MAKE_SOCK | LANDLOCK_ACCESS_FS_MAKE_FIFO | LANDLOCK_ACCESS_FS_MAKE_BLOCK | \
  LANDLOCK_ACCESS_FS_MAKE_SYM | LANDLOCK_ACCESS_FS_REFER)
int main(int argc, char **argv) {
  int abi = syscall(SYS_landlock_create_ruleset, NULL, 0, LANDLOCK_CREATE_RULESET_VERSION);
  if (abi < 3) { fprintf(stderr, "landlock abi %d, need 3\n", abi); return 2; }
  if (argc == 2 && !strcmp(argv[1], "--abi")) { printf("%d\n", abi); return 0; }
  struct landlock_ruleset_attr attr = { .handled_access_fs = DIR_W };
  int rules = syscall(SYS_landlock_create_ruleset, &attr, sizeof(attr), 0);
  if (rules < 0) { perror("create_ruleset"); return 1; }
  int i = 1;
  for (; i < argc && strcmp(argv[i], "--"); i++) {
    struct stat st;
    int fd = open(argv[i], O_PATH | O_CLOEXEC);
    if (fd < 0 || fstat(fd, &st)) { perror(argv[i]); return 1; }
    struct landlock_path_beneath_attr path = {
      .allowed_access = S_ISDIR(st.st_mode) ? DIR_W : FILE_W, .parent_fd = fd };
    if (syscall(SYS_landlock_add_rule, rules, LANDLOCK_RULE_PATH_BENEATH, &path, 0)) { perror("add_rule"); return 1; }
  }
  if (prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0)) { perror("no_new_privs"); return 1; }
  if (syscall(SYS_landlock_restrict_self, rules, 0)) { perror("restrict_self"); return 1; }
  execvp(argv[i + 1], argv + i + 1);
  perror("execvp");
  return 1;
}
EOF
if ! command -v gcc > /dev/null; then
  echo "   ├─ landlock"
  echo "   │  └─ not tested = no gcc here to build the helper"
elif ! gcc -O2 -o "$WORK/confine" "$WORK/confine.c" 2> "$WORK/err"; then
  echo "   ├─ landlock"
  echo "   │  └─ helper does not compile = $(head -c 300 "$WORK/err" | tr '\n' ' ')"
else
  echo "   ├─ landlock abi = $("$WORK/confine" --abi) · helper = $(stat -c %s "$WORK/confine") bytes"
  report "landlock" "$WORK/confine" "$OWN" /dev/null --

  # a run inside a confined run: rules only ever tighten, so what may the inner one write?
  mkdir -p "$WORK/inner"
  echo "   ├─ landlock, a run inside a run (outer owns own/, inner owns inner/)"
  if "$WORK/confine" "$OWN" /dev/null -- "$WORK/confine" "$WORK/inner" /dev/null -- bash -c "echo a > '$WORK/inner/f'" 2> /dev/null; then
    echo "   │  ├─ inner writes inner/ = ok"
  else
    echo "   │  ├─ inner writes inner/ = denied"
  fi
  if "$WORK/confine" "$OWN" /dev/null -- "$WORK/confine" "$WORK/inner" /dev/null -- bash -c "echo a > '$OWN/f'" 2> /dev/null; then
    echo "   │  └─ inner writes own/ = ok"
  else
    echo "   │  └─ inner writes own/ = denied"
  fi
fi

# bubblewrap: a mount namespace, the root bound read-only
if command -v bwrap > /dev/null; then
  report "bwrap" bwrap --ro-bind / / --dev-bind /dev/null /dev/null --bind "$OWN" "$OWN" --
else
  echo "   ├─ bwrap"
  echo "   │  └─ absent"
fi

# systemd: a transient user unit with a read-only root
report "systemd-run --user" systemd-run --user --quiet --pipe --wait --collect --same-dir \
  -p ProtectSystem=strict -p ProtectHome=read-only -p ReadWritePaths="$OWN" --

echo "   └─ baseline, unconfined"
began=$(date +%s%N)
for _ in $(seq "$RUNS"); do env true; done
ended=$(date +%s%N)
echo "      └─ cost = $(( (ended - began) / RUNS / 1000 )) us per start, over $RUNS"
