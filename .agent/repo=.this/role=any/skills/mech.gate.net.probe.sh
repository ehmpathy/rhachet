#!/usr/bin/env bash
######################################################################
# .what = measure what the watch itself costs the box, in cpu and ram,
#         beside what it saves once a skill runs away
#
# .why  = a watch that burns more than it recovers is not worth it. this
#         counts both sides by the kernel's own count, per cgroup, so
#         how busy the box is changes neither
#
# usage:
#   rhx mech.gate.net.probe
#   rhx mech.gate.net.probe --runs 400 --gates 100 --span 20
#
#   --runs   sound runs on each side, by turns, for the cost of one
#   --gates  gates that wait at the same time, for their ram and cpu
#   --span   seconds that each runaway is replayed, on each side
#
# guarantee:
#   - makes only cgroups it names rhachetgateprobe*, under this user's
#     own manager, and removes every one at exit
#   - the runaways are capped at 4 cores and 2 GiB in all, on both sides
#   - each strike is charged a real start of rhachet's bun binary, as a
#     stand-in for the settler
#   - exit 0 = probe ran, each figure printed; 2 = host unfit
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

RUNS=400
GATES=100
SPAN=20
while [ $# -gt 0 ]; do
  case "$1" in
    --runs) RUNS="$2"; shift 2 ;;
    --gates) GATES="$2"; shift 2 ;;
    --span) SPAN="$2"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,25p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done
# a file that each bash reads as it starts would make every figure larger, the runaway's most of all
unset BASH_ENV
command -v gcc > /dev/null || { echo "✋ ConstraintError: gcc is absent; this probe builds a small c file" >&2; exit 2; }

HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
BUN="$PWD/bin/run.bun.rhachet-run.bc"
[ -x "$BUN" ] || { echo "✋ ConstraintError: $BUN is absent. fix: npm run build" >&2; exit 2; }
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
mkdir -p "$WORK/locks"

drop_tree() {
  [ -d "$1" ] || return 0
  echo 1 > "$1/cgroup.kill" 2> /dev/null
  sleep 0.3
  find "$1" -mindepth 1 -depth -type d -exec rmdir {} \; 2> /dev/null
  rmdir "$1" 2> /dev/null
}
cleanup() { drop_tree "$NODE"; rm -rf "$WORK"; return 0; }
trap cleanup EXIT

GATE="$WORK/gate"
gcc -O2 -static -o "$GATE" "$HERE/mech.gate.probe.c" || exit 2

# one side of a comparison: `self` has whoever calls, and each gate; `runs` has each run's own node
mkdir "$NODE"
echo "+cpu +memory +pids" > "$NODE/cgroup.subtree_control"
echo "400000 100000" > "$NODE/cpu.max"
echo 2147483648 > "$NODE/memory.max"
side() {
  mkdir "$NODE/$1"; echo "+cpu +memory +pids" > "$NODE/$1/cgroup.subtree_control"
  mkdir "$NODE/$1/self" "$NODE/$1/runs"; echo "+cpu +memory +pids" > "$NODE/$1/runs/cgroup.subtree_control"
}
cpu_of()  { awk '$1=="usage_usec"{print $2}' "$NODE/$1/cpu.stat"; }
ram_of()  { cat "$NODE/$1/memory.current"; }
peak_of() { cat "$NODE/$1/memory.peak"; }
deep_of() { cat "$NODE/$1/pids.peak"; }
enter()   { echo "$BASHPID" > "$NODE/$1/self/cgroup.procs"; }
workers() { cat /proc/[0-9]*/stat 2> /dev/null | awk '$2 ~ /^\(kworker/ {t += $14 + $15} END {print t * 10000}'; }
sec()     { awk -v u="$1" 'BEGIN { printf "%.2f", u / 1000000 }'; }
mib()     { awk -v b="$1" 'BEGIN { printf "%.1f", b / 1048576 }'; }

printf 'exit 0\n' > "$WORK/sound.sh"

# 1. a sound run, bare and gated, in blocks by turns
side sound.bare; side sound.gated
bare_block()  { enter sound.bare;  local i; for i in $(seq 20); do bash "$WORK/sound.sh"; done; }
gated_block() { enter sound.gated; local i; for i in $(seq 20); do "$GATE" "$NODE/sound.gated/runs" "r$1.$i" 60000 60000 536870912 64 "$WORK/locks" 4 -- bash "$WORK/sound.sh" 3> /dev/null; done; }
KW_BARE=0; KW_GATED=0
for block in $(seq $((RUNS / 20))); do
  K0=$(workers); ( bare_block ) 2> /dev/null; K1=$(workers); ( gated_block "$block" ) 2> /dev/null; K2=$(workers)
  KW_BARE=$((KW_BARE + K1 - K0)); KW_GATED=$((KW_GATED + K2 - K1))
done
DONE=$(( RUNS / 20 * 20 ))
EACH_BARE=$(( $(cpu_of sound.bare) / DONE )); EACH_GATED=$(( $(cpu_of sound.gated) / DONE ))
EACH_WATCH=$(( EACH_GATED - EACH_BARE ))
EACH_WORKER=$(( (KW_GATED - KW_BARE) / DONE ))

# 2. many gates that wait at the same time, over runs that sleep
side wait.bare; side wait.gated
( enter wait.bare;  for i in $(seq "$GATES"); do sleep 60 & done; wait ) 2> /dev/null &
( enter wait.gated; for i in $(seq "$GATES"); do "$GATE" "$NODE/wait.gated/runs" "w$i" 60000 60000 536870912 64 - 0 -- sleep 60 3> /dev/null & done; wait ) 2> /dev/null &
sleep 3
WAIT_RAM=$(( ($(ram_of wait.gated) - $(ram_of wait.bare)) / GATES ))
C0=$(cpu_of wait.gated); sleep 10; WAIT_CPU=$(( $(cpu_of wait.gated) - C0 ))
WAIT_UP=$(cat "$NODE/wait.gated/pids.current")
drop_tree "$NODE/wait.bare"; drop_tree "$NODE/wait.gated"

# 3. the rare part: one start of the bun binary
side settle
( enter settle; for i in 1 2 3 4 5; do "$BUN" run --skill mech.no.such.skill > /dev/null 2>&1; done )
SETTLE_CPU=$(( $(cpu_of settle) / 5 )); SETTLE_RAM=$(peak_of settle)

# 4. a skill that runs away, called again and again, with and without the watch
#    a: each call leaves a loop alive, some 13 births a second, as the crons of 2026-11-29 did
#    b: each call never ends
cat > "$WORK/leaves.sh" << 'EOF'
setsid bash -c 'while :; do bash -c :; sleep 0.13; done' < /dev/null > /dev/null 2>&1 &
exit 0
EOF
printf 'while :; do :; done\n' > "$WORK/spins.sh"

unwatched() { # <side> <file> <every>
  enter "$1"; local t
  for ((t = 0; t < SPAN; t += $3)); do bash "$2" & sleep "$3"; done
}
watched() { # <side> <file> <every>
  enter "$1"; local t n=0 strikes="$WORK/$1.strikes" ended="$WORK/$1.ended" refused="$WORK/$1.refused"
  : > "$strikes"; : > "$refused"
  for ((t = 0; t < SPAN; t += $3)); do
    n=$((n + 1))
    if [ "$(wc -l < "$strikes")" -ge 3 ]; then
      # quarantined: a gate starts, sees it may not run, and says so
      "$GATE" "$NODE/$1/runs" "q$n" 1000 0 0 0 "$WORK/locks" 0 -- bash "$2" 3>> "$refused"
    else
      (
        "$GATE" "$NODE/$1/runs" "r$n" 1000 0 536870912 64 - 0 -- bash "$2" 3> "$WORK/$1.v$n" 2> /dev/null
        grep -q '^ran' "$WORK/$1.v$n" || { cat "$WORK/$1.v$n" >> "$strikes"; "$BUN" run --skill mech.no.such.skill > /dev/null 2>&1; }
      ) &
    fi
    sleep "$3"
  done
}
replay() { # <name> <file> <every>
  side "$1.bare"; side "$1.watched"
  ( unwatched "$1.bare" "$2" "$3" ) > /dev/null 2>&1 & local a=$!
  ( watched "$1.watched" "$2" "$3" ) > /dev/null 2>&1 & local b=$!
  wait "$a" "$b"
  local bare watched gates
  bare=$(cpu_of "$1.bare"); watched=$(cpu_of "$1.watched"); gates=$(cpu_of "$1.watched/self")
  local calls=$(( (SPAN + $3 - 1) / $3 ))
  echo "   ├─ $4: $calls calls in $SPAN s, one each $3 s"
  echo "   │  ├─ with no watch = $(sec "$bare") s of cpu · $(mib "$(peak_of "$1.bare")") MiB at once · $(deep_of "$1.bare") tasks at once · $(cat "$NODE/$1.bare/pids.current") alive after the last call"
  echo "   │  ├─ with the watch = $(sec "$watched") s of cpu, all of the watch in it · $(mib "$(peak_of "$1.watched")") MiB at once · $(deep_of "$1.watched") tasks at once · $(cat "$NODE/$1.watched/pids.current") alive after"
  echo "   │  │  ├─ of that, whoever calls, each gate, and 3 settlers = $(sec "$gates") s"
  echo "   │  │  └─ ended and struck = $(wc -l < "$WORK/$1.watched.strikes") · refused = $(wc -l < "$WORK/$1.watched.refused")"
  echo "   │  └─ saved = $(sec $((bare - watched))) s of cpu in $SPAN s, which pays for the watch over $(( (bare - watched) / EACH_WATCH )) sound runs"
  drop_tree "$NODE/$1.bare"; drop_tree "$NODE/$1.watched"
}

# one such loop by itself, µs of cpu per second
side loop
( enter loop; bash "$WORK/leaves.sh" )
sleep 1; C0=$(cpu_of loop); sleep 10; LOOP_US=$(( ($(cpu_of loop) - C0) / 10 ))
drop_tree "$NODE/loop"

echo "🧮 mech.gate.net.probe --runs $DONE --gates $GATES --span $SPAN"
echo "   ├─ host = $(uname -r) · load $(cut -d' ' -f1 /proc/loadavg) on $(nproc) cores"
echo "   ├─ one sound run, cpu"
echo "   │  ├─ with no gate = $EACH_BARE µs"
echo "   │  ├─ gated, every cap set = $EACH_GATED µs"
echo "   │  ├─ so the watch adds = $EACH_WATCH µs"
echo "   │  └─ and in the kernel's own workers, box-wide, so a rough figure = $EACH_WORKER µs"
echo "   ├─ $GATES gates that wait at once, on $WAIT_UP tasks"
echo "   │  ├─ ram, each, its cgroup's own share in it = $((WAIT_RAM / 1024)) KiB"
echo "   │  └─ cpu, all of them together over 10 s = $WAIT_CPU µs"
echo "   ├─ the rare part, one start of the bun binary = $((SETTLE_CPU / 1000)) ms of cpu · $(mib "$SETTLE_RAM") MiB at once"
replay leaves "$WORK/leaves.sh" 1 "a skill that leaves a loop alive"
replay spins "$WORK/spins.sh" 5 "a skill that never ends"
# 5. a day where no skill runs away: this worktree's own tool calls, each with every hook that a bash call has
MANIFEST="$PWD/.agent/.actors/actor.via.repo=ambient/brain/.claude/hooks.dispatch.manifest"
RULES=$(grep -E '^# (Pre|Post)ToolUse · ' "$MANIFEST" 2> /dev/null | awk -F ' · ' '$2 == "*" || $2 ~ /(^|\|)Bash(\||$)/' | wc -l)
grep -h '"type":"assistant"' "$PWD"/.agent/.actors/*/brain/.claude/projects/*/*.jsonl 2> /dev/null > "$WORK/said"
CALLS=$(grep -o '"type":"tool_use","id":"toolu_[A-Za-z0-9]*"' "$WORK/said" | sort -u | wc -l)
DAYS=$(grep -o '"timestamp":"[0-9-]*' "$WORK/said" | sort -u | wc -l)
if [ "$DAYS" -gt 0 ] && [ "$RULES" -gt 0 ]; then
  DAILY=$(( CALLS / DAYS * RULES ))
  DAILY_US=$(( DAILY * (EACH_WATCH + (EACH_WORKER > 0 ? EACH_WORKER : 0)) ))
  echo "   ├─ a day with no runaway, in this worktree"
  echo "   │  ├─ $CALLS tool calls over $DAYS days, $RULES hooks on each at most = $DAILY hook runs a day"
  echo "   │  ├─ the watch over all of them = $(sec "$DAILY_US") s of cpu a day, $(awk -v u="$DAILY_US" -v n="$(nproc)" 'BEGIN { printf "%.4f", u / 1000000 / 86400 / n * 100 }') % of this box"
  echo "   │  └─ one loop of the first kind, left alive, burns that in = $(awk -v u="$DAILY_US" -v l="$LOOP_US" 'BEGIN { printf "%.1f", u / l / 60 }') min"
fi
echo "   └─ done; each figure is the kernel's own count for a cgroup, so it has no other work of this box in it"
