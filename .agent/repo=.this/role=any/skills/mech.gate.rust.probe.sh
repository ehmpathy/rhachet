#!/usr/bin/env bash
######################################################################
# .what = the run gate written in c beside the same gate written in rust:
#         what each adds to a sound run, what each costs as it waits, how
#         large each is, and whether each ends a breach alike
#
# .why  = the gate runs around every hook, so its language may cost a
#         hook no more than it does today. this says so by the kernel's
#         own count, per cgroup
#
# usage:
#   rhx mech.gate.rust.probe
#   rhx mech.gate.rust.probe --runs 1000 --gates 100
#
# guarantee:
#   - builds with gcc and rustc alone: no crate, so no network
#   - makes only cgroups it names rhachetgateprobe*, under this user's
#     own manager, and removes every one at exit
#   - exit 0 = probe ran, each figure printed; 2 = host unfit
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

RUNS=1000
GATES=100
while [ $# -gt 0 ]; do
  case "$1" in
    --runs) RUNS="$2"; shift 2 ;;
    --gates) GATES="$2"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,20p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done
# a file that each bash reads as it starts would drown the figure sought
unset BASH_ENV
command -v gcc > /dev/null || { echo "✋ ConstraintError: gcc is absent; fix: apt install gcc" >&2; exit 2; }
command -v rustc > /dev/null || { echo "✋ ConstraintError: rustc is absent; fix: see https://rustup.rs" >&2; exit 2; }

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

gcc -O2 -static -o "$WORK/gate.c" "$HERE/mech.gate.probe.c" || exit 2
T0=$EPOCHREALTIME
rustc --crate-name mech_gate --edition 2021 -C opt-level=2 -C lto=fat -C panic=abort -C codegen-units=1 -C strip=symbols -C target-feature=+crt-static \
  -o "$WORK/gate.rust" "$HERE/mech.gate.probe.rs" 2> "$WORK/err" || { echo "💥 MalfunctionError: the rust gate did not build" >&2; head -n 60 "$WORK/err" >&2; exit 1; }
BUILD_S=$(awk -v a="$T0" -v b="$EPOCHREALTIME" 'BEGIN { printf "%.1f", b - a }')

mkdir "$NODE"
echo "+cpu +memory +pids" > "$NODE/cgroup.subtree_control"
echo "400000 100000" > "$NODE/cpu.max"
echo 2147483648 > "$NODE/memory.max"
side() {
  mkdir "$NODE/$1"; echo "+cpu +memory +pids" > "$NODE/$1/cgroup.subtree_control"
  mkdir "$NODE/$1/self" "$NODE/$1/runs"; echo "+cpu +memory +pids" > "$NODE/$1/runs/cgroup.subtree_control"
}
cpu_of() { awk '$1=="usage_usec"{print $2}' "$NODE/$1/cpu.stat"; }
ram_of() { cat "$NODE/$1/memory.current"; }
enter()  { echo "$BASHPID" > "$NODE/$1/self/cgroup.procs"; }

# 1. a sound run with no gate, with the c gate, and with the rust one, in blocks by turns
printf 'exit 0\n' > "$WORK/sound.sh"
side bare; side c; side rust
bare_block()  { enter bare; local i; for i in $(seq 20); do bash "$WORK/sound.sh"; done; }
gated_block() { enter "$1"; local i; for i in $(seq 20); do "$WORK/gate.$1" "$NODE/$1/runs" "r$2.$i" 60000 60000 536870912 64 "$WORK/locks" 4 -- bash "$WORK/sound.sh" 3> /dev/null; done; }
for block in $(seq $((RUNS / 20))); do
  ( bare_block ) 2> /dev/null; ( gated_block c "$block" ) 2> /dev/null; ( gated_block rust "$block" ) 2> /dev/null
done
DONE=$(( RUNS / 20 * 20 ))
BARE=$(( $(cpu_of bare) / DONE )); C=$(( $(cpu_of c) / DONE )); RUST=$(( $(cpu_of rust) / DONE ))

# 2. many of each that wait at the same time
for of in c rust; do
  side "wait.$of"
  ( enter "wait.$of"; for i in $(seq "$GATES"); do "$WORK/gate.$of" "$NODE/wait.$of/runs" "w$i" 60000 60000 536870912 64 - 0 -- sleep 60 3> /dev/null & done; wait ) 2> /dev/null &
done
side wait.bare; ( enter wait.bare; for i in $(seq "$GATES"); do sleep 60 & done; wait ) 2> /dev/null &
sleep 3
W0C=$(cpu_of wait.c); W0R=$(cpu_of wait.rust); sleep 10
WAIT_CPU_C=$(( $(cpu_of wait.c) - W0C )); WAIT_CPU_R=$(( $(cpu_of wait.rust) - W0R ))
WAIT_RAM_C=$(( ($(ram_of wait.c) - $(ram_of wait.bare)) / GATES / 1024 )); WAIT_RAM_R=$(( ($(ram_of wait.rust) - $(ram_of wait.bare)) / GATES / 1024 ))
for of in c rust bare; do drop_tree "$NODE/wait.$of"; done

# 3. each breach, by each gate: the same word, and the same exit
printf 'for i in 1 2 3 4; do sleep 60 & done; sleep 60 & wait\n' > "$WORK/depth.sh"
printf 'sleep 60 & head -c 300000000 /dev/zero | tail > /dev/null; sleep 60\n' > "$WORK/ram.sh"
printf 'setsid sleep 60 & sleep 60\n' > "$WORK/wall.sh"
printf 'while :; do :; done\n' > "$WORK/cpu.sh"
printf 'setsid sleep 60 < /dev/null > /dev/null 2>&1 & exit 0\n' > "$WORK/orphan.sh"
printf 'exit 7\n' > "$WORK/own.sh"
side breach
breach() { # <gate> <file> <wall> <cpu> <ram> <pids>
  "$WORK/gate.$1" "$NODE/breach/runs" "$1.$2" "$3" "$4" "$5" "$6" - 0 -- bash "$WORK/$2.sh" 3> "$WORK/verdict" 2> /dev/null
  echo "$? $(cut -d' ' -f1 "$WORK/verdict") $(grep -o 'removed=.' "$WORK/verdict")"
}

echo "🧮 mech.gate.rust.probe --runs $DONE --gates $GATES"
echo "   ├─ host = $(uname -r) · load $(cut -d' ' -f1 /proc/loadavg) on $(nproc) cores"
echo "   ├─ built by = gcc $(gcc -dumpfullversion) · $(rustc --version | cut -d' ' -f1,2), in $BUILD_S s"
echo "   ├─ size, static = $(( $(stat -c %s "$WORK/gate.c") / 1024 )) KiB in c · $(( $(stat -c %s "$WORK/gate.rust") / 1024 )) KiB in rust"
echo "   ├─ cpu one sound run costs = $BARE µs with no gate"
echo "   │  ├─ the c gate adds = $((C - BARE)) µs"
echo "   │  └─ the rust gate adds = $((RUST - BARE)) µs"
echo "   ├─ $GATES of each that wait at once"
echo "   │  ├─ ram, each = $WAIT_RAM_C KiB in c · $WAIT_RAM_R KiB in rust"
echo "   │  └─ cpu, all together over 10 s = $WAIT_CPU_C µs in c · $WAIT_CPU_R µs in rust"
echo "   └─ each end, as exit, word, and whether its node is gone"
verdicts() { # <last> <label> <file> <caps...>
  local mark='├─' label="$2" file="$3"; [ "$1" = last ] && mark='└─'; shift 3
  local by_c by_rust same=alike
  by_c=$(breach c "$file" "$@"); by_rust=$(breach rust "$file" "$@")
  [ "$by_c" = "$by_rust" ] || same="🔴 rust said $by_rust"
  echo "      $mark $label = $by_c · $same"
}
verdicts more "a fork past its depth" depth 60000 0 0 5
verdicts more "ram past 64 MiB" ram 60000 0 67108864 0
verdicts more "past its wall" wall 250 0 0 0
verdicts more "past its cpu" cpu 60000 300 0 0
verdicts more "a process left" orphan 60000 0 0 0
verdicts last "a skill that exits 7" own 60000 60000 536870912 64

# 4. which signals a skill finds ignored, where its caller ignores none, and where it ignores SIGPIPE
printf 'grep SigIgn /proc/self/status | cut -f2\n' > "$WORK/signals.sh"
ignored() { "$WORK/gate.$1" "$NODE/breach/runs" "$1.sig.$2" 60000 0 0 0 - 0 -- bash "$WORK/signals.sh" 3> /dev/null; }
echo "   signals a skill finds ignored"
echo "      ├─ its caller ignores none = $(bash "$WORK/signals.sh") with no gate · $(ignored c a) in c · $(ignored rust a) in rust"
echo "      └─ its caller ignores SIGPIPE = $(trap '' PIPE; bash "$WORK/signals.sh") with no gate · $(trap '' PIPE; ignored c b) in c · $(trap '' PIPE; ignored rust b) in rust"
