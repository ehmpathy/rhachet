#!/usr/bin/env bash
######################################################################
# .what = probe what a box shows once its cap on tasks was met: by a
#         fork in a node below it, as a container's is, with no process
#         of ours alive to see it
#
# .why  = the kernel refuses such a fork and ends no process, so there is
#         no kill to count. which figure outlives it, on this kernel, and
#         does it tell "full to the last one" from "past it"
#
# usage:
#   rhx mech.box.depth.probe         ~5 s
#
# guarantee:
#   - makes only slices named rhachetdepth<pid>, and removes them
#   - never more than 40 tasks
#   - exit 0 = probe printed, 2 = host unfit
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

while [ $# -gt 0 ]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,19p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done
systemctl --user show-environment > /dev/null 2>&1 || { echo "✋ ConstraintError: no systemd user manager answers" >&2; exit 2; }
command -v gcc > /dev/null || { echo "✋ ConstraintError: gcc is absent" >&2; exit 2; }

SLICE="rhachetdepth$$.slice"
DROP="$HOME/.config/systemd/user/$SLICE.d"
WORK="$(git rev-parse --show-toplevel)/.temp/mech.box.depth.probe.$$"
BOX=""
cleanup() {
  [ -n "$BOX" ] && echo 1 > "$BOX/cgroup.kill" 2> /dev/null
  sleep 0.1
  [ -n "$BOX" ] && rmdir "$BOX/a" > /dev/null 2>&1
  systemctl --user stop "$SLICE" > /dev/null 2>&1
  rm -rf "$DROP" "$WORK"
  systemctl --user daemon-reload > /dev/null 2>&1
  return 0
}
trap cleanup EXIT

mkdir -p "$WORK" "$DROP"
cat > "$WORK/fork.c" << 'C'
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
/* join <node>, then fork <n> children that sleep. says how many were refused */
int main(int argc, char **argv) {
  FILE *procs = fopen(argv[1], "w");
  fprintf(procs, "%d", getpid());
  fclose(procs);
  int refused = 0;
  for (int i = 0; i < atoi(argv[2]); i++) {
    pid_t pid = fork();
    if (pid == 0) { sleep(20); _exit(0); }
    if (pid < 0) refused++;
  }
  printf("%d", refused);
  fflush(stdout);
  fclose(stdout);
  sleep(20);
  return 0;
}
C
gcc -O2 -o "$WORK/fork" "$WORK/fork.c" || exit 2

capped() { printf '[Slice]\nTasksMax=%s\n' "$1" > "$DROP/box.conf"; systemctl --user daemon-reload; }
found() { BOX="/sys/fs/cgroup$(systemctl --user show -p ControlGroup --value "$SLICE")"; }
made() { found; echo "+pids" > "$BOX/cgroup.subtree_control"; mkdir -p "$BOX/a"; }
figures() {
  echo "box: max $(cat "$BOX/pids.max") · alive $(cat "$BOX/pids.current") · peak $(cat "$BOX/pids.peak") · refused by its events $(awk '{print $2}' "$BOX/pids.events") · refused by the events of the node that forked $(awk '{print $2}' "$BOX/a/pids.events")"
}
round() {
  "$WORK/fork" "$BOX/a/cgroup.procs" "$2" > "$WORK/said" 2> /dev/null &
  sleep 0.5
  echo "   ├─ $1, refused $(cat "$WORK/said")"
  echo "   │  ├─ $(figures)"
  echo 1 > "$BOX/cgroup.kill"
  sleep 0.3
  echo "   │  └─ all of it ended = $(figures)"
}

echo "🔭 mech.box.depth.probe"
echo "   ├─ kernel $(uname -r), $(systemctl --version | head -1)"
capped 17
systemctl --user start "$SLICE"
made
round "a budget of 16, the kernel's cap one above it, 16 tasks" 15
round "the same, 17 tasks" 16
round "the same, 30 tasks" 29
capped 33
echo "   ├─ the budget raised to 32 = $(figures)"
rmdir "$BOX/a"
systemctl --user stop "$SLICE"
systemctl --user start "$SLICE"
made
echo "   └─ the slice stopped and started = $(figures)"
exit 0
