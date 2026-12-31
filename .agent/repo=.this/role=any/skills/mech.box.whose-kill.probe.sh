#!/usr/bin/env bash
######################################################################
# .what = probe whether the kernel tells whose ram cap a kill was at: the
#         box's own, the sum's above it, or one above all of ours, and
#         whether one breach can be counted as one
#
# .why  = the first is the keeper's own breach, a strike. the second is a
#         full sum, and strikes no one. the third is the host. the
#         `oom_kill` count of the box rises for each of them, and by one
#         per process, so three workers lost at once read as three
#
# usage:
#   rhx mech.box.whose-kill.probe         ~5 s
#
# guarantee:
#   - makes only slices named rhachetwhose<pid>, and removes them
#   - never uses more than 128 MiB of ram, nor any swap
#   - exit 0 = probe printed, 2 = no user manager here
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

while [ $# -gt 0 ]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,20p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done
if ! systemctl --user show-environment > /dev/null 2>&1; then
  echo "✋ ConstraintError: no systemd user manager answers" >&2
  exit 2
fi

SLICE="rhachetwhose$$.slice"
DROP="$HOME/.config/systemd/user/$SLICE.d"
NODE=""
cleanup() {
  [ -n "$NODE" ] && echo 1 > "$NODE/sum/cgroup.kill" 2> /dev/null
  sleep 0.1
  [ -n "$NODE" ] && rmdir "$NODE"/sum/box/a "$NODE"/sum/box/b "$NODE"/sum/box "$NODE"/sum > /dev/null 2>&1
  systemctl --user stop "$SLICE" > /dev/null 2>&1
  rm -rf "$DROP"
  systemctl --user daemon-reload > /dev/null 2>&1
  return 0
}
trap cleanup EXIT

mkdir -p "$DROP"
printf '[Slice]\nMemoryMax=128M\nMemorySwapMax=0\n' > "$DROP/box.conf"
systemctl --user daemon-reload
systemctl --user start "$SLICE"
NODE="/sys/fs/cgroup$(systemctl --user show -p ControlGroup --value "$SLICE")"
SUM="$NODE/sum"
BOX="$SUM/box"
mkdir -p "$SUM"
echo "+memory" > "$NODE/cgroup.subtree_control"
echo "+memory" > "$SUM/cgroup.subtree_control"
mkdir -p "$BOX"
echo "+memory" > "$BOX/cgroup.subtree_control"
mkdir -p "$BOX/a" "$BOX/b"

# `at its cap` is the node's own count, `memory.events.local`: a breach of a node below it is not in there
counts() {
  awk '$1 == "oom" { printf "at its cap %s  ", $2 }' "$1/memory.events.local"
  awk '$1 == "oom_kill" || $1 == "oom_group_kill" { printf "%s %s  ", $1, $2 }' "$1/memory.events"
}
burn() {
  bash -c 'echo $$ > "$1/cgroup.procs"; exec tail /dev/zero' _ "$1" > /dev/null 2>&1 &
}
calm() {
  bash -c 'echo $$ > "$1/cgroup.procs"; exec sleep 30' _ "$1" > /dev/null 2>&1 &
}
alive() { cat "$BOX/a/cgroup.procs" "$BOX/b/cgroup.procs" | wc -l; }
round() {
  echo "$2" > "$SUM/memory.max"
  echo "$3" > "$BOX/memory.max"
  echo "$4" > "$BOX/memory.oom.group"
  echo "   ├─ $1"
  echo "   │  ├─ before = box: $(counts "$BOX") · sum: $(counts "$SUM")"
  calm "$BOX/b"
  sleep 0.2
  for _ in $(seq "$5"); do burn "$BOX/a"; done
  sleep 2
  echo "   │  ├─ after = box: $(counts "$BOX") · sum: $(counts "$SUM")"
  echo "   │  └─ alive in the box = $(alive)"
  echo 1 > "$BOX/cgroup.kill"
  wait
}

MIB=1048576
below() { awk '$1 == "oom" { print $2 }' "$BOX/memory.events"; }
echo "🔭 mech.box.whose-kill.probe"
echo "   ├─ kernel $(uname -r), under a cap of 128 MiB that is no sum of ours, as the host's own would be"
round "one hog, the box's own cap" max $((32 * MIB)) 0 1
round "one hog, the sum's cap" $((64 * MIB)) max 0 1
round "one hog, the cap above all of ours" max max 0 1
echo $((32 * MIB)) > "$BOX/a/memory.max"
BELOW="$(below)"
round "one hog, a cap inside the box, as a container's own" max max 0 1
echo "   │     the box's count with all below it: $BELOW, then $(below)"
echo max > "$BOX/a/memory.max"
round "five hogs at once, the box's own cap, each process by itself" max $((32 * MIB)) 0 5
round "five hogs at once, the box's own cap, the box as one group" max $((32 * MIB)) 1 5
round "one hog, the sum's cap, the box as one group" $((64 * MIB)) max 1 1
round "one hog, the cap above all of ours, the box as one group" max max 1 1
echo 1 > "$NODE/memory.oom.group"
sed -i 's/=128M/=96M/' "$DROP/box.conf"
systemctl --user daemon-reload
echo "   └─ the group flag on a slice, after a daemon-reload with a new cap = $(cat "$NODE/memory.oom.group"), at $(cat "$NODE/memory.max") bytes"
exit 0
