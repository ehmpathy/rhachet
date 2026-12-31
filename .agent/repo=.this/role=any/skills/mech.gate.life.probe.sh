#!/usr/bin/env bash
######################################################################
# .what = prove how a run's gate lives, at three seams:
#         - its run file: can a peer read a healthy run as dead
#         - a hook's run: the dispatcher owns the gate, the rule waits
#           for its word; what a dead gate or a dead dispatcher leaves
#         - a call from inside a disk fence: does the gate outside it
#           give the callee a node, a wall, and an exit code
#
# .why  = each is a place where two processes share one file, or one
#         relies on the other to be there; a review found all three
#
# usage:
#   rhx mech.gate.life.probe
#   rhx mech.gate.life.probe --runs 200 --rules 10
#
# guarantee:
#   - makes only cgroups it names rhachetgatelife*, under this user's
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
    --help|-h) sed -n '2,21p' "$0"; exit 0 ;;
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
NODE="$DELEG/rhachetgatelife$$"
WORK="$PWD/.temp/rhachetgatelife$$"
RUNTIME="${XDG_RUNTIME_DIR:-/run/user/$UID_NOW}/rhachetgatelife$$"
mkdir -p "$WORK/own" "$RUNTIME/named" "$RUNTIME/unnamed"

cleanup() {
  if [ -d "$NODE" ]; then
    echo 1 > "$NODE/cgroup.kill" 2> /dev/null
    sleep 0.1
    find "$NODE" -mindepth 1 -depth -type d -exec rmdir {} \; 2> /dev/null
    rmdir "$NODE" 2> /dev/null
  fi
  rm -rf "$WORK" "$RUNTIME"
  return 0
}
trap cleanup EXIT

LIFE="$WORK/life"
gcc -O2 -static -o "$LIFE" "$HERE/mech.gate.life.probe.c" || exit 2
mkdir "$NODE"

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

# 1. the run file: 6 writers and 4 readers for 2 s, by each protocol
RACE_NAMED=$("$LIFE" race "$RUNTIME/named" 2000 named)
RACE_UNNAMED=$("$LIFE" race "$RUNTIME/unnamed" 2000 unnamed)

# 2. a hook's event, as the dispatcher would run it: event <tag> <rules> <rule-file> <wall-ms> [gate]
#    three pipes per rule: `go` to the rule, the verdict from the gate, the rule's exit code back to the gate
#    every rule starts before any verdict pipe is open, so no rule has an end of one, and its close is the gate's end alone
CODES=()
VERDICTS=()
RECORDS=()
event() {
  local tag="$1" n="$2" rule="$3" wall="$4" gate="${5:-$LIFE}" i go word at="$RUNTIME/$1"
  local rules=() gates=() fifos=() ears=() mouths=() said
  CODES=()
  VERDICTS=()
  RECORDS=()
  for (( i = 0; i < n; i++ )); do fifos+=("$at.$i.go" "$at.$i.verdict" "$at.$i.code"); done
  mkfifo "${fifos[@]}"
  for (( i = 0; i < n; i++ )); do
    ( IFS= read -r go < "$at.$i.go"; [ "$go" = go ] || exit 2; . "$rule" ) &
    rules[i]=$!
  done
  for (( i = 0; i < n; i++ )); do
    exec {said}<> "$at.$i.verdict" {ears[i]}< "$at.$i.verdict" {mouths[i]}<> "$at.$i.code"
    "$gate" join "$NODE" "$tag.$i" "$wall" "${rules[i]}" "$at.$i.go" "$said" "$at.$i.record" < "$at.$i.code" &
    gates[i]=$!
    exec {said}>&-
  done
  # the first word of each: `go`, or the end of the pipe, which says the rule never started; then it runs with no gate
  for (( i = 0; i < n; i++ )); do
    VERDICTS[i]=lost
    IFS= read -r -u "${ears[i]}" word || { VERDICTS[i]='no gate'; echo go > "$at.$i.go"; }
  done
  for (( i = 0; i < n; i++ )); do
    [ -n "${KILL_GATE_AFTER:-}" ] && { sleep "$KILL_GATE_AFTER"; kill -9 "${gates[i]}"; }
    [ "${VERDICTS[i]}" = lost ] && IFS= read -r -u "${ears[i]}" "VERDICTS[i]"
    [ -n "${VERDICTS[i]}" ] || VERDICTS[i]=lost
    [ "${VERDICTS[i]}" = lost ] && kill -KILL "${rules[i]}" 2> /dev/null
    wait "${rules[i]}" 2> /dev/null
    CODES[i]=$?
    [ "${VERDICTS[i]}" = ended ] && echo "${CODES[i]}" >&"${mouths[i]}"
    go="${ears[i]}"; exec {go}<&-
    wait "${gates[i]}" 2> /dev/null
    go="${mouths[i]}"; exec {go}>&-
    RECORDS[i]=none
    [ -f "$at.$i.record" ] && IFS= read -r "RECORDS[i]" < "$at.$i.record"
  done
  rm -f "${fifos[@]}"
}
printf 'exit 0\n' > "$WORK/rule.sh"
printf 'exit 7\n' > "$WORK/seven.sh"
printf 'setsid sleep 60 & sleep 60\n' > "$WORK/slow.sh"
sourced()     { ( . "$WORK/rule.sh" ) & wait $!; }
owned()       { event "o$1" 1 "$WORK/rule.sh" 60000; }
many_sourced() { local i p=(); for (( i = 0; i < RULES; i++ )); do ( . "$WORK/rule.sh" ) & p+=($!); done; wait "${p[@]}"; }
many_owned()   { event "m$1" "$RULES" "$WORK/rule.sh" 60000; }
SOURCED=$(timed sourced); OWNED=$(timed owned)
MANY_SOURCED=$(timed many_sourced); MANY_OWNED=$(timed many_owned)

event keep 1 "$WORK/seven.sh" 60000; KEEP="exit ${CODES[0]}, verdict ${VERDICTS[0]}, record ${RECORDS[0]}"
T0=$(now_us); event wall 1 "$WORK/slow.sh" 250 2> /dev/null
WALL="exit ${CODES[0]}, verdict ${VERDICTS[0]}, record ${RECORDS[0]}, after $(( ($(now_us) - T0) / 1000 )) ms"
T0=$(now_us); event absent 1 "$WORK/seven.sh" 60000 /bin/false 2> /dev/null
ABSENT="exit ${CODES[0]}, verdict ${VERDICTS[0]}, after $(( ($(now_us) - T0) / 1000 )) ms"
T0=$(now_us); KILL_GATE_AFTER=0.3 event dead 1 "$WORK/slow.sh" 60000 2> /dev/null
DEAD="exit ${CODES[0]}, verdict ${VERDICTS[0]}, after $(( ($(now_us) - T0) / 1000 )) ms · $(wc -l < "$NODE/dead.0/cgroup.procs" 2> /dev/null || echo 0) left in its node"
echo 1 > "$NODE/dead.0/cgroup.kill" 2> /dev/null

# the dispatcher itself ended by kill -9, while its rule runs
( event orphan 1 "$WORK/slow.sh" 60000 ) 2> /dev/null &
BOSS=$!
sleep 0.4
ORPHAN_BEFORE=$(wc -l < "$NODE/orphan.0/cgroup.procs" 2> /dev/null || echo 0)
kill -9 "$BOSS"; wait "$BOSS" 2> /dev/null; sleep 0.3
ORPHAN_AFTER=gone; [ -d "$NODE/orphan.0" ] && ORPHAN_AFTER="$(wc -l < "$NODE/orphan.0/cgroup.procs") alive"

# a wait for room, on all the places at once: one of two hangs, the other frees; then a burst of seven on a width of two
places() {
  mkdir -p "$RUNTIME/$1"
  "$LIFE" place "$RUNTIME/$1" 2 3000 0 > /dev/null & local hung=$!
  "$LIFE" place "$RUNTIME/$1" 2 "$2" 0 > /dev/null & local soon=$!
  sleep 0.05
  [ "$1" = killed ] && ( sleep 0.15; kill -9 "$soon" ) &
  "$LIFE" place "$RUNTIME/$1" 2 0 2000
  kill -9 "$hung" "$soon" 2> /dev/null
  wait 2> /dev/null
}
FREED=$(places freed 200 2> /dev/null)
KILLED=$(places killed 3000 2> /dev/null)
mkdir -p "$RUNTIME/burst"
T0=$(now_us)
BURST=$(for (( i = 0; i < 7; i++ )); do "$LIFE" place "$RUNTIME/burst" 2 100 2000 & done; wait)
BURST="$(grep -c '^place' <<< "$BURST") of 7 let in, all done after $(( ($(now_us) - T0) / 1000 )) ms"

# 3. a call made from inside a disk fence
SOCK="$RUNTIME/caller.sock"
cat > "$WORK/fenced.sh" <<EOF
mkdir "$NODE/try" 2> /dev/null && echo "a node of its own = made" || echo "a node of its own = denied"
( : > "$RUNTIME/try" ) 2> /dev/null && echo "a file in the runtime dir = made" || echo "a file in the runtime dir = denied"
echo ok > "$WORK/own/file" && echo "a file in its own dir = made"
"$LIFE" inner "$SOCK" callee 60000 -- bash -c 'sed "s|.*/||" /proc/self/cgroup > "$WORK/own/where"; exit 7'; echo "a callee that exits 7 = exit \$?, in the node \$(cat "$WORK/own/where")"
"$LIFE" inner "$SOCK" slow 250 -- bash -c 'setsid sleep 60 & sleep 60'; echo "a callee past its wall = exit \$?"
"$LIFE" inner "$SOCK" write 60000 -- bash -c ': > "$WORK/outside"' 2> /dev/null; echo "a callee that writes outside the caller's dir = exit \$?"
EOF
FENCED=$("$LIFE" outer "$NODE" "$SOCK" "$WORK/own" -- bash "$WORK/fenced.sh" 2>&1)

printf '"%s" inner "%s" left 60000 -- sleep 60 &\nsleep 0.3; exit 0\n' "$LIFE" "$SOCK" > "$WORK/leaves.sh"
"$LIFE" outer "$NODE" "$SOCK" "$WORK/own" -- bash "$WORK/leaves.sh" > /dev/null 2>&1
sleep 0.2
CALLEE_AFTER=gone; [ -d "$NODE/left" ] && CALLEE_AFTER="$(wc -l < "$NODE/left/cgroup.procs") alive"

ask_once() { "$LIFE" inner "$SOCK" "t$1" 60000 -- /bin/true; }
export LIFE SOCK RUNS
export -f ask_once timed median now_us
ASKED=$("$LIFE" outer "$NODE" "$SOCK" "$WORK/own" -- bash -c 'timed ask_once' 2> /dev/null)
bare_true() { /bin/true; }
BARE=$(timed bare_true)

echo "🧮 mech.gate.life.probe --runs $RUNS --rules $RULES"
echo "   ├─ host = $(uname -r) · load $(cut -d' ' -f1 /proc/loadavg) on $(nproc) cores"
echo "   ├─ a run's file, 6 writers and 4 readers for 2 s"
echo "   │  ├─ named, then locked = $RACE_NAMED"
echo "   │  └─ locked, then named = $RACE_UNNAMED"
echo "   ├─ a hook whose gate is the dispatcher's own child, median µs"
echo "   │  ├─ one rule = $SOURCED with no gate, $OWNED with one"
echo "   │  ├─ $RULES at once = $MANY_SOURCED with none, $MANY_OWNED with one each"
echo "   │  ├─ a rule that exits 7 = $KEEP"
echo "   │  ├─ past its wall of 250 ms = $WALL"
echo "   │  ├─ a gate that never came up = $ABSENT"
echo "   │  ├─ a gate ended by kill -9 at 300 ms = $DEAD"
echo "   │  └─ the dispatcher ended by kill -9 = $ORPHAN_BEFORE alive before, node $ORPHAN_AFTER after"
echo "   ├─ a wait for one of two places, up to 2 s"
echo "   │  ├─ one hangs, the other ends at 200 ms = $FREED"
echo "   │  ├─ one hangs, the other is ended by kill -9 at 200 ms = $KILLED"
echo "   │  └─ seven at once, 100 ms each = $BURST"
echo "   └─ a call from inside a disk fence"
while IFS= read -r line; do echo "      ├─ $line"; done <<< "$FENCED"
echo "      ├─ a caller that ends while its callee runs = callee $CALLEE_AFTER"
echo "      └─ one call, median µs = $BARE bare, ${ASKED:-unread} through the gate outside"
