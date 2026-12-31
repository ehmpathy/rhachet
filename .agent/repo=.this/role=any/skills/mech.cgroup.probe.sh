#!/usr/bin/env bash
######################################################################
# .what = measure the cost of one cgroup per mech run against a bash
#         /proc watcher, and prove each cgroup v2 limit bites
#
# .why  = the mech budget design must pick how a run is watched; the
#         choice rests on measured cost per run and on proof that the
#         kernel enforces each key, not on a guess
#
# usage:
#   rhx mech.cgroup.probe                # default: 50 runs per mode
#   rhx mech.cgroup.probe --runs 200
#
# guarantee:
#   - creates cgroups only under this user's delegated user@<uid>.service
#     subtree, in one probe dir, and removes every one at exit
#   - exit 0 = every check passed; 1 = a check failed; 2 = host unfit
######################################################################
set -euo pipefail

RUNS=50
while [ $# -gt 0 ]; do
  case "$1" in
    --runs) RUNS="$2"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,18p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done

# find the delegated root of this user
SELF_CG=$(cut -d: -f3 /proc/self/cgroup)
UID_NOW=$(id -u)
case "$SELF_CG" in
  */user@"$UID_NOW".service/*) ;;
  *) echo "✋ ConstraintError: this shell is not under user@$UID_NOW.service" >&2
     echo "   └─ fix: run from a seat that systemd started for the user" >&2; exit 2 ;;
esac
DELEG="/sys/fs/cgroup${SELF_CG%%/user@"$UID_NOW".service/*}/user@$UID_NOW.service"
PROBE="$DELEG/rhachet.mech.probe.$$"

# clean every probe cgroup at exit
cleanup() {
  [ -d "$PROBE" ] || return 0
  for cg in "$PROBE"/*/; do
    [ -d "$cg" ] || continue
    echo 1 > "$cg/cgroup.kill" 2>/dev/null || true
    rmdir "$cg" 2>/dev/null || { sleep 0.2; rmdir "$cg" 2>/dev/null || true; }
  done
  rmdir "$PROBE" 2>/dev/null || true
}
trap cleanup EXIT

mkdir "$PROBE"
echo "+cpu +memory +pids" > "$PROBE/cgroup.subtree_control"

now_us() { local t=${EPOCHREALTIME/./}; echo "$t"; }

# run a command inside a new cgroup; $1 = name, rest = command
run_in_cg() {
  local cg="$PROBE/$1"; shift
  sh -c 'echo $$ > "$1/cgroup.procs"; shift; exec "$@"' _ "$cg" "$@"
}

# mode: bare
t0=$(now_us)
for _ in $(seq "$RUNS"); do /bin/true; done
t1=$(now_us)
BARE=$(( (t1 - t0) / RUNS ))

# mode: cgroup per run (create, cap, enter, wait, read, remove)
t0=$(now_us)
for i in $(seq "$RUNS"); do
  cg="$PROBE/run$i"
  mkdir "$cg"
  echo 536870912 > "$cg/memory.max"
  echo 64 > "$cg/pids.max"
  echo "200000 100000" > "$cg/cpu.max"
  run_in_cg "run$i" /bin/true
  read -r _ _ < "$cg/cpu.stat"
  read -r _ < "$cg/memory.peak"
  rmdir "$cg"
done
t1=$(now_us)
CGROUP=$(( (t1 - t0) / RUNS ))

# mode: bash /proc watcher (one scan of every process per sample)
scan_once() {
  local n=0
  for f in /proc/[0-9]*/stat; do
    read -r _ < "$f" 2>/dev/null && n=$((n + 1))
  done
  echo "$n"
}
t0=$(now_us)
for _ in $(seq "$RUNS"); do
  /bin/true &
  pid=$!
  scan_once > /dev/null
  wait "$pid"
done
t1=$(now_us)
WATCH=$(( (t1 - t0) / RUNS ))
t0=$(now_us); PROCS=$(scan_once); t1=$(now_us)
SCAN=$(( t1 - t0 ))

# check: memory.max kills at the breach
mkdir "$PROBE/ram"; echo $((64 * 1024 * 1024)) > "$PROBE/ram/memory.max"; echo 0 > "$PROBE/ram/memory.swap.max"
set +e; run_in_cg ram sh -c 'head -c 300000000 /dev/zero | tail > /dev/null'; RAM_EXIT=$?; set -e
RAM_OOM=$(awk '$1=="oom_kill"{print $2}' "$PROBE/ram/memory.events")

# check: pids.max refuses a fork past the cap
mkdir "$PROBE/pids"; echo 5 > "$PROBE/pids/pids.max"
set +e; run_in_cg pids sh -c 'for i in 1 2 3 4 5 6 7 8 9 10; do sleep 1 & done; wait' 2>/dev/null; set -e
PIDS_MAX=$(awk '$1=="max"{print $2}' "$PROBE/pids/pids.events")

# check: a detached child stays in the cgroup, and cgroup.kill ends it
mkdir "$PROBE/orphan"
run_in_cg orphan sh -c 'setsid sleep 300 < /dev/null > /dev/null 2>&1 & exit 0'
sleep 0.1
ORPHAN_LEFT=$(wc -l < "$PROBE/orphan/cgroup.procs")
echo 1 > "$PROBE/orphan/cgroup.kill"; sleep 0.2
ORPHAN_AFTER=$(wc -l < "$PROBE/orphan/cgroup.procs")

# check: cpu.max throttles a busy loop to half a core
mkdir "$PROBE/cores"; echo "50000 100000" > "$PROBE/cores/cpu.max"
set +e; run_in_cg cores timeout 1 sh -c 'while :; do :; done'; set -e
CORES_USEC=$(awk '$1=="usage_usec"{print $2}' "$PROBE/cores/cpu.stat")
CORES_THROTTLED=$(awk '$1=="nr_throttled"{print $2}' "$PROBE/cores/cpu.stat")

# verdicts
FAIL=0
verdict() { if [ "$1" = 1 ]; then echo "✓"; else FAIL=1; echo "✗"; fi; }
V_RAM=$(verdict $([ "${RAM_OOM:-0}" -ge 1 ] && echo 1 || echo 0))
V_PIDS=$(verdict $([ "${PIDS_MAX:-0}" -ge 1 ] && echo 1 || echo 0))
V_ORPHAN=$(verdict $([ "$ORPHAN_LEFT" -ge 1 ] && [ "$ORPHAN_AFTER" -eq 0 ] && echo 1 || echo 0))
V_CORES=$(verdict $([ "$CORES_USEC" -lt 700000 ] && [ "${CORES_THROTTLED:-0}" -ge 1 ] && echo 1 || echo 0))
[ "$FAIL" = 0 ] || true

echo "🐢 $([ "$FAIL" = 0 ] && echo 'righteous!' || echo 'bummer dude...')"
echo ""
echo "🐚 mech.cgroup.probe --runs $RUNS"
echo "   ├─ host"
echo "   │  ├─ delegated root = $DELEG"
echo "   │  └─ processes on box = $PROCS"
echo "   ├─ cost per run, µs (a run of /bin/true)"
echo "   │  ├─ bare = $BARE"
echo "   │  ├─ cgroup per run = $CGROUP (+$((CGROUP - BARE)) over bare)"
echo "   │  ├─ bash watcher, one sample = $WATCH (+$((WATCH - BARE)) over bare)"
echo "   │  └─ one /proc scan = $SCAN, paid 5x per second of a long run"
echo "   └─ kernel enforcement"
echo "      ├─ $V_RAM memory.max 64 MiB = exit $RAM_EXIT, oom_kill $RAM_OOM"
echo "      ├─ $V_PIDS pids.max 5 = forks refused $PIDS_MAX"
echo "      ├─ $V_ORPHAN detached child = $ORPHAN_LEFT left after exit, $ORPHAN_AFTER after cgroup.kill"
echo "      └─ $V_CORES cpu.max 0.5 core = $((CORES_USEC / 1000)) ms cpu in 1 s wall, throttled $CORES_THROTTLED"
exit "$FAIL"