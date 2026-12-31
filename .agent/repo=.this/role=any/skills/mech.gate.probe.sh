#!/usr/bin/env bash
######################################################################
# .what = measure a run gate written in c: what it adds to a run, and
#         how fast it ends one at each key; then, whether run nodes of
#         our own and a systemd slice can share one parent slice
#
# .why  = the gate's form rests on these figures: bash cannot wait on
#         a kernel event, and bun costs ~25 ms per start
#
# usage:
#   rhx mech.gate.probe
#   rhx mech.gate.probe --runs 200
#
# guarantee:
#   - makes only cgroups and units it names rhachetgateprobe*, under
#     this user's own manager, and removes every one at exit
#   - exit 0 = probe ran, each figure printed; 2 = host unfit
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

RUNS=100
while [ $# -gt 0 ]; do
  case "$1" in
    --runs) RUNS="$2"; shift 2 ;;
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
P="rhachetgateprobe$$"
NODE="$DELEG/$P"
WORK="$PWD/.temp/$P"
mkdir -p "$WORK/locks"

drop_tree() {
  [ -d "$1" ] || return 0
  echo 1 > "$1/cgroup.kill" 2> /dev/null
  sleep 0.1
  find "$1" -mindepth 1 -depth -type d -exec rmdir {} \; 2> /dev/null
  rmdir "$1" 2> /dev/null
}
cleanup() {
  drop_tree "$NODE"
  [ -n "${ROLE_DIR:-}" ] && drop_tree "$ROLE_DIR/runs"
  systemctl --user stop "$P-keeper.slice" "$P.slice" > /dev/null 2>&1
  systemctl --user revert "$P-keeper.slice" "$P.slice" > /dev/null 2>&1
  rm -rf "$WORK"
  return 0
}
trap cleanup EXIT

GATE="$WORK/gate"
gcc -O2 -static -o "$GATE" "$HERE/mech.gate.probe.c" || exit 2
GATE_KIB=$(( $(stat -c %s "$GATE") / 1024 ))

mkdir "$NODE"
echo "+cpu +memory +pids" > "$NODE/cgroup.subtree_control"

now_us() { echo "${EPOCHREALTIME/./}"; }
median() { sort -n | awk '{v[NR]=$1} END {print v[int((NR+1)/2)]}'; }
timed() { # timed <label-fn>: prints the median µs of RUNS calls
  local i t0
  for i in $(seq "$RUNS"); do
    t0=$(now_us)
    "$1" "$i" > /dev/null 2>&1
    echo $(( $(now_us) - t0 ))
  done | median
}

# 1. what a gate adds, with every cap set
printf 'exit 0\n' > "$WORK/skill.sh"
bare_true()   { /bin/true; }
gated_true()  { "$GATE" "$NODE" "r$1" 60000 60000 536870912 64 "$WORK/locks" 4 -- /bin/true 3> /dev/null; }
bare_bash()   { bash "$WORK/skill.sh"; }
gated_bash()  { "$GATE" "$NODE" "r$1" 60000 60000 536870912 64 "$WORK/locks" 4 -- bash "$WORK/skill.sh" 3> /dev/null; }
sourced()     { ( . "$WORK/skill.sh" ); }
BARE_TRUE=$(timed bare_true); GATED_TRUE=$(timed gated_true)
BARE_BASH=$(timed bare_bash); GATED_BASH=$(timed gated_bash)
SOURCED=$(timed sourced)

# 2. how fast each breach ends a run
verdict_of() { cat "$WORK/verdict"; }
span_ms() { awk -v a="$1" -v b="$2" 'BEGIN { printf "%.1f", (b - a) * 1000 }'; }
done_at() { sed -n 's/.*done_at=\([0-9.]*\).*/\1/p' "$WORK/verdict"; }

printf 'for i in 1 2 3 4; do sleep 60 & done; echo "$EPOCHREALTIME" > "%s/forked"; sleep 60 & wait\n' "$WORK" > "$WORK/storm.sh"
"$GATE" "$NODE" storm 60000 0 0 5 - 0 -- bash "$WORK/storm.sh" 3> "$WORK/verdict" 2> /dev/null; STORM_EXIT=$?
STORM_MS=$(span_ms "$(cat "$WORK/forked")" "$(done_at)"); STORM=$(verdict_of)

printf 'sleep 60 & head -c 300000000 /dev/zero | tail > /dev/null; sleep 60\n' > "$WORK/ram.sh"
"$GATE" "$NODE" ram 60000 0 67108864 0 - 0 -- bash "$WORK/ram.sh" 3> "$WORK/verdict" 2> /dev/null; RAM_EXIT=$?; RAM=$(verdict_of)

T0=$EPOCHREALTIME
"$GATE" "$NODE" wall 250 0 0 0 - 0 -- bash -c 'setsid sleep 60 & sleep 60' 3> "$WORK/verdict" 2> /dev/null; WALL_EXIT=$?
WALL_MS=$(span_ms "$T0" "$(done_at)"); WALL=$(verdict_of)

"$GATE" "$NODE" cpu 60000 300 0 0 - 0 -- bash -c 'while :; do :; done' 3> "$WORK/verdict" 2> /dev/null; CPU_EXIT=$?; CPU=$(verdict_of)
"$GATE" "$NODE" orphan 60000 0 0 0 - 0 -- bash -c 'setsid sleep 60 < /dev/null > /dev/null 2>&1 & exit 0' 3> "$WORK/verdict"; ORPHAN_EXIT=$?; ORPHAN=$(verdict_of)

# 3. an invoker ended by kill -9: does the run end with it
bash -c '"$@" & echo $! > "$0.gate"; wait' "$WORK/dead" "$GATE" "$NODE" dead 60000 0 0 0 - 0 -- sleep 60 3> "$WORK/verdict" &
INVOKER=$!
sleep 0.5
DEAD_BEFORE=$(awk '$1=="populated"{print $2}' "$NODE/dead/cgroup.events" 2> /dev/null)
T0=$EPOCHREALTIME
kill -9 "$INVOKER"; wait "$INVOKER" 2> /dev/null
sleep 0.5
DEAD=$(verdict_of); DEAD_MS=$(span_ms "$T0" "$(done_at)")
DEAD_NODE=gone; [ -d "$NODE/dead" ] && DEAD_NODE='still there'

# 4. the gate itself ended by kill -9: what is left
"$GATE" "$NODE" lost 60000 0 0 0 - 0 -- sleep 60 3> /dev/null &
LOST=$!
sleep 0.3; kill -9 "$LOST"; wait "$LOST" 2> /dev/null; sleep 0.2
LOST_LEFT=$(wc -l < "$NODE/lost/own/cgroup.procs" 2> /dev/null)

# 5. run nodes of our own beside a systemd slice, under one parent slice
systemctl --user set-property --runtime "$P.slice" MemoryMax=512M > /dev/null 2>&1
systemctl --user start "$P.slice"
ROLE_DIR="/sys/fs/cgroup$(systemctl --user show -p ControlGroup --value "$P.slice")"
echo "+cpu +memory +pids" > "$ROLE_DIR/cgroup.subtree_control"
mkdir "$ROLE_DIR/runs"; echo "+cpu +memory +pids" > "$ROLE_DIR/runs/cgroup.subtree_control"
"$GATE" "$ROLE_DIR/runs" mixed 60000 0 268435456 32 - 0 -- sleep 60 3> /dev/null &
MIXED=$!
sleep 0.2
caps_now() { echo "$(cat "$ROLE_DIR/runs/mixed/own/memory.max" 2> /dev/null || echo gone)/$(cat "$ROLE_DIR/runs/mixed/own/pids.max" 2> /dev/null || echo gone) [$(cat "$ROLE_DIR/cgroup.subtree_control" 2> /dev/null)]"; }
MIX_START=$(caps_now)
systemctl --user set-property --runtime "$P-keeper.slice" MemoryMax=128M > /dev/null 2>&1
systemctl --user start "$P-keeper.slice"; sleep 0.2; MIX_KEEPER=$(caps_now)
systemctl --user daemon-reload; sleep 0.5; MIX_RELOAD=$(caps_now)
systemd-run --user --scope --quiet --slice="$P-keeper.slice" true > /dev/null 2>&1; sleep 0.5; MIX_SCOPE=$(caps_now)
systemctl --user stop "$P-keeper.slice"; sleep 0.5; MIX_STOP=$(caps_now)
systemctl --user set-property --runtime "$P.slice" MemoryMax=400M > /dev/null 2>&1; sleep 0.3; MIX_SET=$(caps_now)
kill "$MIXED" 2> /dev/null; wait "$MIXED" 2> /dev/null

echo "🧮 mech.gate.probe --runs $RUNS"
echo "   ├─ host = $(uname -r) · $(systemctl --version | head -n 1) · load $(cut -d' ' -f1 /proc/loadavg) on $(nproc) cores"
echo "   ├─ the gate = $GATE_KIB KiB, static"
echo "   ├─ what it adds, median µs"
echo "   │  ├─ /bin/true = $BARE_TRUE bare, $GATED_TRUE gated"
echo "   │  ├─ a bash file = $BARE_BASH bare, $GATED_BASH gated"
echo "   │  └─ the same file sourced in a subshell, as a hook is today = $SOURCED"
echo "   ├─ how a breach ends a run"
echo "   │  ├─ proc.depth, a fork past 5 = exit $STORM_EXIT, all gone $STORM_MS ms after the fork before it"
echo "   │  │  └─ $STORM"
echo "   │  ├─ iron.ram.size 64 MiB = exit $RAM_EXIT"
echo "   │  │  └─ $RAM"
echo "   │  ├─ time.wall 250 ms, with a setsid child = exit $WALL_EXIT, all gone at $WALL_MS ms"
echo "   │  │  └─ $WALL"
echo "   │  ├─ time.cpu 300 ms = exit $CPU_EXIT"
echo "   │  │  └─ $CPU"
echo "   │  └─ a setsid child left at exit = exit $ORPHAN_EXIT"
echo "   │     └─ $ORPHAN"
echo "   ├─ a kill -9"
echo "   │  ├─ of the invoker = populated $DEAD_BEFORE before, node $DEAD_NODE, all gone in $DEAD_MS ms"
echo "   │  │  └─ $DEAD"
echo "   │  └─ of the gate = ${LOST_LEFT:-0} process left in its node"
echo "   └─ our run node beside a systemd slice, under one parent slice: ram/tasks [controllers the parent hands down]"
echo "      ├─ at start = $MIX_START"
echo "      ├─ once the keeper slice starts = $MIX_KEEPER"
echo "      ├─ after a daemon-reload = $MIX_RELOAD"
echo "      ├─ after a scope ran in the keeper slice = $MIX_SCOPE"
echo "      ├─ once the keeper slice stops = $MIX_STOP"
echo "      └─ after a cap is set on the parent = $MIX_SET"
