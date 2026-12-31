#!/usr/bin/env bash
######################################################################
# .what = probe how an rhx inside a disk fence hears its gate, with no file
#
# .why  = rhx reads what its gate says of a run once the gate has ended. a
#         file for that must be opened by rhx, and inside a fence it can
#         open none but in its caller's own dir, where it counts as the
#         caller's bytes. spawnSync has one pipe that node and bun both
#         read: the child's stderr. so all the gate says goes over that,
#         each piece with its name and its length ahead
#
# usage:
#   rhx mech.fence.words.probe            ~3 s
#
# guarantee:
#   - writes only under .temp/mech.fence.words.probe.<pid>/, removed at exit
#   - exit 0 = probe printed, 2 = host unfit
######################################################################
set -euo pipefail

while [[ $# -gt 0 ]]; do
  case "$1" in
    --repo | --role | --skill) shift; [[ "${1:-}" != --* && -n "${1:-}" ]] && shift ;;
    --help | -h) sed -n '2,20p' "${BASH_SOURCE[0]}"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown argument: $1" >&2; exit 2 ;;
  esac
done
command -v gcc > /dev/null || { echo "✋ ConstraintError: gcc is absent, so the probe cannot be built here" >&2; exit 2; }

ROOT="$(git rev-parse --show-toplevel)"
WORK="$ROOT/.temp/mech.fence.words.probe.$$"
mkdir -p "$WORK/own"
trap 'rm -rf -- "$WORK"' EXIT

cat > "$WORK/probe.c" << 'C'
#define _GNU_SOURCE
#include <fcntl.h>
#include <linux/landlock.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/syscall.h>
#include <sys/wait.h>
#include <unistd.h>

/* fence <own dir> <command…>: may write below that dir and /dev alone */
static int fence(char **argv) {
  struct landlock_ruleset_attr set = {.handled_access_fs =
      LANDLOCK_ACCESS_FS_WRITE_FILE | LANDLOCK_ACCESS_FS_MAKE_REG | LANDLOCK_ACCESS_FS_MAKE_DIR |
      LANDLOCK_ACCESS_FS_REMOVE_FILE | LANDLOCK_ACCESS_FS_REMOVE_DIR | LANDLOCK_ACCESS_FS_MAKE_SOCK};
  int fd = syscall(SYS_landlock_create_ruleset, &set, sizeof set, 0);
  if (fd < 0) return perror("landlock"), 2;
  const char *open_to[] = {argv[2], "/dev"};
  for (int i = 0; i < 2; i++) {
    struct landlock_path_beneath_attr rule = {.allowed_access = set.handled_access_fs,
                                              .parent_fd = open(open_to[i], O_PATH | O_CLOEXEC)};
    if (syscall(SYS_landlock_add_rule, fd, LANDLOCK_RULE_PATH_BENEATH, &rule, 0)) return perror("rule"), 2;
  }
  prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0);
  if (syscall(SYS_landlock_restrict_self, fd, 0)) return perror("restrict"), 2;
  execvp(argv[3], argv + 3);
  return 127;
}

static void piece(const char *name, const char *text, size_t n) {
  char head[64];
  int h = snprintf(head, sizeof head, "%s\t%zu\n", name, n);
  if (write(2, head, h) != h) return;
  while (n > 0) {
    ssize_t did = write(2, text, n);
    if (did <= 0) return;
    text += did;
    n -= did;
  }
}

/* gate <command…>: a stand-in. its child's stderr is a pipe of its own, so stderr stays the gate's to speak on */
static int gate(char **argv) {
  signal(SIGPIPE, SIG_IGN);
  int err[2];
  if (pipe2(err, O_CLOEXEC)) return 1;
  piece("verdict", "go\n", 3);
  pid_t pid = fork();
  if (!pid) {
    signal(SIGPIPE, SIG_DFL);
    dup2(err[1], 2);
    execvp(argv[2], argv + 2);
    _exit(127);
  }
  close(err[1]);
  static char last[4 << 20];
  size_t n = 0;
  ssize_t did;
  while ((did = read(err[0], last + n, sizeof last - n)) > 0) n += did;
  int how;
  waitpid(pid, &how, 0);
  piece("verdict", "ended\n", 6);
  size_t kept = n > 1 << 20 ? 1 << 20 : n;
  piece("err", last + n - kept, kept);
  piece("say", "a line for a person\n", 20);
  return WEXITSTATUS(how);
}

int main(int argc, char **argv) { return strcmp(argv[1], "fence") ? gate(argv) : fence(argv); }
C
gcc -O2 -o "$WORK/probe" "$WORK/probe.c" || exit 2

# an rhx, as far as this probe asks: starts the gate by spawnSync, and reads the pieces
cat > "$WORK/rhx.js" << 'JS'
const { spawnSync } = require('node:child_process');
const { openSync } = require('node:fs');
const [probe, own, runtime] = process.argv.slice(2);
const opened = (path) => {
  try {
    openSync(path, 'w');
    return 'opened';
  } catch (error) {
    return error.code;
  }
};
const since = Date.now();
const run = spawnSync(
  probe,
  [
    'gate',
    'bash',
    '-c',
    'sleep 1 2> /dev/null > /dev/null & head -c 3000000 /dev/zero | tr "\\0" x >&2; exit 7',
  ],
  { stdio: ['inherit', 'inherit', 'pipe'], maxBuffer: 8 * 1024 * 1024 },
);
const pieces = [];
let rest = run.stderr;
while (rest.length > 0) {
  const end = rest.indexOf(10);
  const [name, size] = rest.subarray(0, end).toString().split('\t');
  const from = end + 1;
  const till = from + Number(size);
  pieces.push(`${name} ${rest.subarray(from, till).length}`);
  rest = rest.subarray(till);
}
console.log(`   │  ├─ a file for it in the runtime dir = ${opened(runtime)}`);
console.log(`   │  ├─ by stderr = exit ${run.status}, ${pieces.join(' · ')}, after ${Date.now() - since} ms`);
JS

echo "🔬 mech.fence.words.probe"
echo "   ├─ kernel $(uname -r)"
for by in node "$ROOT/node_modules/.bin/bun"; do
  echo "   ├─ inside a fence, by ${by##*/} $("$by" --version)"
  "$WORK/probe" fence "$WORK/own" "$by" "$WORK/rhx.js" "$WORK/probe" "$WORK/own" "${XDG_RUNTIME_DIR:-/tmp}/mech.fence.words.probe.$$"
  echo "   │  └─ files in its own dir = $(find "$WORK/own" -type f | wc -l)"
done
echo "   └─ the rhx of this checkout, inside a fence"
said="$("$WORK/probe" fence "$WORK/own" "$ROOT/bin/rhx" say-hello from-a-fence 2>&1)" && code=0 || code=$?
echo "      ├─ exit $code"
echo "      ├─ said = $(tail -n 1 <<< "$said")"
echo "      └─ files in its own dir = $(find "$WORK/own" -type f | wc -l)"
exit 0
