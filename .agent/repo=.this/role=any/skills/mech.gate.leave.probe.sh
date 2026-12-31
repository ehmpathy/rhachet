#!/usr/bin/env bash
######################################################################
# .what = probe two figures: how long a process takes to move itself from
#         one node into the one beside it, and what our own bun binary
#         takes in ram and in tasks
#
# .why  = a skill's gate may leave its caller's node before it forks, so
#         that a settler is no part of the caller's budget. what does the
#         move cost, and how much is at stake
#
# usage:
#   rhx mech.gate.leave.probe         ~5 s
#
# guarantee:
#   - makes only slices named rhachetleave<pid>, and removes them
#   - exit 0 = probe printed, 2 = host unfit
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

while [ $# -gt 0 ]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,17p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done
systemctl --user show-environment > /dev/null 2>&1 || { echo "✋ ConstraintError: no systemd user manager answers" >&2; exit 2; }
command -v gcc > /dev/null || { echo "✋ ConstraintError: gcc is absent" >&2; exit 2; }

ROOT="$(git rev-parse --show-toplevel)"
SLICE="rhachetleave$$.slice"
WORK="$ROOT/.temp/mech.gate.leave.probe.$$"
BOX=""
cleanup() {
  [ -n "$BOX" ] && echo 1 > "$BOX/cgroup.kill" 2> /dev/null
  sleep 0.1
  [ -n "$BOX" ] && rmdir "$BOX/own" "$BOX/gate" "$BOX/bun" > /dev/null 2>&1
  systemctl --user stop "$SLICE" > /dev/null 2>&1
  rm -rf "$WORK"
  return 0
}
trap cleanup EXIT

mkdir -p "$WORK"
cat > "$WORK/leave.c" << 'C'
#include <stdio.h>
#include <string.h>
#include <time.h>
#include <fcntl.h>
#include <unistd.h>
/* join <own>, then time one move into <gate>, in µs */
static int join(const char *path) {
  int fd = open(path, O_WRONLY | O_CLOEXEC);
  if (fd < 0) return -1;
  int done = write(fd, "0", 1);
  close(fd);
  return done == 1 ? 0 : -1;
}
int main(int argc, char **argv) {
  struct timespec a, b;
  if (join(argv[1])) return 1;
  usleep(20000);
  clock_gettime(CLOCK_MONOTONIC, &a);
  if (join(argv[2])) return 1;
  clock_gettime(CLOCK_MONOTONIC, &b);
  printf("%ld\n", (b.tv_sec - a.tv_sec) * 1000000 + (b.tv_nsec - a.tv_nsec) / 1000);
  return 0;
}
C
gcc -O2 -o "$WORK/leave" "$WORK/leave.c" || exit 2

echo "🔭 mech.gate.leave.probe"
echo "   ├─ kernel $(uname -r), load $(cut -d' ' -f1 /proc/loadavg)"
systemctl --user start "$SLICE"
BOX="/sys/fs/cgroup$(systemctl --user show -p ControlGroup --value "$SLICE")"
echo "+pids +memory +cpu" > "$BOX/cgroup.subtree_control"
mkdir -p "$BOX/own" "$BOX/gate" "$BOX/bun"

for _ in $(seq 1 60); do "$WORK/leave" "$BOX/own/cgroup.procs" "$BOX/gate/cgroup.procs"; done | sort -n > "$WORK/took"
echo "   ├─ one move, 60 times = median $(sed -n 30p "$WORK/took") µs, slowest $(tail -n 1 "$WORK/took") µs"

for name in roles run; do
  rmdir "$BOX/bun"; mkdir "$BOX/bun"
  (echo 0 > "$BOX/bun/cgroup.procs"; exec "$ROOT/bin/run.bun.rhachet-$name.bc" "$name" --help > /dev/null 2>&1)
  echo "   ├─ run.bun.rhachet-$name.bc $name --help = most ram $(($(cat "$BOX/bun/memory.peak") / 1048576)) MiB, most tasks $(cat "$BOX/bun/pids.peak")"
done
echo "   └─ done"
exit 0
