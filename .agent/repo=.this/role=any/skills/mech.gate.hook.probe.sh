#!/usr/bin/env bash
######################################################################
# .what = measure how a hook's rule can enter a run node: started as a
#         new bash by the gate, or joined to it, still sourced in a
#         subshell as the hook dispatcher does today
#
# .why  = the dispatcher sources each rule so that no second bash
#         starts. a gate must not give that back
#
# usage:
#   rhx mech.gate.hook.probe
#   rhx mech.gate.hook.probe --runs 200 --rules 10
#
# guarantee:
#   - makes only cgroups it names rhachetgateprobe*, under this user's
#     own manager, and removes every one at exit
#   - exit 0 = probe ran, each figure printed; 2 = host unfit
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

RUNS=100
RULES=10
while [ $# -gt 0 ]; do
  case "$1" in
    --runs) RUNS="$2"; shift 2 ;;
    --rules) RULES="$2"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,18p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done
command -v gcc > /dev/null || { echo "✋ ConstraintError: gcc is absent; this probe builds a small c file" >&2; exit 2; }

HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
SELF_CG=$(cut -d: -f3 /proc/self/cgroup)
UID_NOW=$(id -u)
case "$SELF_CG" in
  */user@"$UID_NOW".service/*) ;;
  *) echo "✋ ConstraintError: this shell is not under user@$UID_NOW.service" >&2
     echo "   └─ fix: run from a seat that systemd started for the user" >&2; exit 2 ;;
esac
DELEG="/sys/fs/cgroup${SELF_CG%%/user@"$UID_NOW".service/*}/user@$UID_NOW.service"
NODE="$DELEG/rhachetgateprobe$$"
WORK="$PWD/.temp/rhachetgateprobe$$"
mkdir -p "$WORK"

cleanup() {
  if [ -d "$NODE" ]; then
    echo 1 > "$NODE/cgroup.kill" 2> /dev/null
    sleep 0.1
    find "$NODE" -mindepth 1 -depth -type d -exec rmdir {} \; 2> /dev/null
    rmdir "$NODE" 2> /dev/null
  fi
  rm -rf "$WORK"
  return 0
}
trap cleanup EXIT

GATE="$WORK/gate"
gcc -O2 -static -o "$GATE" "$HERE/mech.gate.probe.c" || exit 2
mkdir "$NODE"
echo "+cpu +memory +pids" > "$NODE/cgroup.subtree_control"
CAPS=(60000 60000 536870912 64 - 0)

now_us() { echo "${EPOCHREALTIME/./}"; }
median() { sort -n | awk '{v[NR]=$1} END {print v[int((NR+1)/2)]}'; }
timed() {
  local i t0
  for i in $(seq "$RUNS"); do
    t0=$(now_us)
    "$1" "$i" > /dev/null 2>&1
    echo $(( $(now_us) - t0 ))
  done | median
}

printf 'exit 0\n' > "$WORK/rule.sh"
fresh()       { bash "$WORK/rule.sh"; }
fresh_noenv() { env -u BASH_ENV bash "$WORK/rule.sh"; }
sourced()     { ( . "$WORK/rule.sh" ); }
started()     { "$GATE" "$NODE" "s$1" "${CAPS[@]}" -- bash "$WORK/rule.sh" 3> /dev/null; }
joined() {
  local verdict fd
  exec {fd}< <(
    ( "$GATE" "$NODE" "j$1" "${CAPS[@]}" join "$$" 3>&1 > /dev/null; exec > /dev/null; . "$WORK/rule.sh" )
  )
  read -r verdict <&"$fd"
  exec {fd}<&-
}
# many rules at once, as one tool call meets them
many() { local i; for i in $(seq "$RULES"); do "$1" "$2.$i" & done; wait; }
many_sourced() { many sourced "$1"; }
many_joined()  { many joined "$1"; }
many_started() { many started "$1"; }

FRESH=$(timed fresh); FRESH_NOENV=$(timed fresh_noenv); SOURCED=$(timed sourced); STARTED=$(timed started); JOINED=$(timed joined)
MANY_SOURCED=$(timed many_sourced); MANY_JOINED=$(timed many_joined); MANY_STARTED=$(timed many_started)

# does a joined rule keep its exit code, and does a breach end it
( "$GATE" "$NODE" keep "${CAPS[@]}" join "$$" 3> "$WORK/keep"; printf 'exit 7\n' > "$WORK/seven.sh"; . "$WORK/seven.sh" ); KEEP=$?
sleep 0.1
T0=$EPOCHREALTIME
( "$GATE" "$NODE" wall 250 0 0 0 - 0 join "$$" 3> "$WORK/wall"; setsid sleep 60 & sleep 60 ) 2> /dev/null; WALL=$?
T1=$EPOCHREALTIME
sleep 0.1
( "$GATE" "$NODE" left 60000 0 0 0 - 0 join "$$" 3> "$WORK/left"; setsid sleep 60 < /dev/null > /dev/null 2>&1 & exit 0 ); LEFT=$?
sleep 0.2

echo "🧮 mech.gate.hook.probe --runs $RUNS --rules $RULES"
echo "   ├─ host = $(uname -r) · load $(cut -d' ' -f1 /proc/loadavg) on $(nproc) cores · BASH_ENV = ${BASH_ENV:-unset}"
echo "   ├─ one rule, median µs"
echo "   │  ├─ sourced, as today = $SOURCED"
echo "   │  ├─ joined, then sourced = $JOINED"
echo "   │  ├─ started by the gate = $STARTED"
echo "   │  ├─ a fresh bash, no gate = $FRESH"
echo "   │  └─ a fresh bash with no BASH_ENV = $FRESH_NOENV"
echo "   ├─ $RULES rules at once, median µs"
echo "   │  ├─ sourced = $MANY_SOURCED"
echo "   │  ├─ joined = $MANY_JOINED"
echo "   │  └─ started = $MANY_STARTED"
echo "   └─ a joined rule"
echo "      ├─ exits 7 = seen as $KEEP · $(cat "$WORK/keep")"
echo "      ├─ past time.wall 250 ms = seen as $WALL after $(awk -v a="$T0" -v b="$T1" 'BEGIN { printf "%.0f", (b - a) * 1000 }') ms · $(cat "$WORK/wall")"
echo "      └─ leaves a setsid child = seen as $LEFT · $(cat "$WORK/left")"
