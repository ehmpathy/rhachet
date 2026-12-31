#!/usr/bin/env bash
######################################################################
# .what = prove, with no root: (1) where a count of oom kills outlives
#         the process it counts, and (2) that the kernel admits exactly
#         N child nodes when many starts race
#
# .why  = a keeper's process may be killed at night, with no rhachet
#         process alive; the next run must still learn how many times.
#         and proc.width needs a refusal no race can slip past
#
# usage:
#   rhx mech.keeper.count.probe
#   rhx mech.keeper.count.probe --racers 100
#
# guarantee:
#   - makes only units and cgroups it names rhachetcountprobe*, under
#     this user's own manager, and removes every one at exit
#   - exit 0 = probe ran, each verdict printed; 2 = host unfit
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

RACERS=60
while [ $# -gt 0 ]; do
  case "$1" in
    --racers) RACERS="$2"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,19p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done

SELF_CG=$(cut -d: -f3 /proc/self/cgroup)
UID_NOW=$(id -u)
case "$SELF_CG" in
  */user@"$UID_NOW".service/*) ;;
  *) echo "✋ ConstraintError: this shell is not under user@$UID_NOW.service" >&2
     echo "   └─ fix: run from a seat that systemd started for the user" >&2; exit 2 ;;
esac
DELEG="/sys/fs/cgroup${SELF_CG%%/user@"$UID_NOW".service/*}/user@$UID_NOW.service"
P="rhachetcountprobe$$"
WIDTH="$DELEG/$P.width"
UNITS_DIR="$HOME/.config/systemd/user"

cleanup() {
  systemctl --user stop "$P"made.slice "$P"bare.slice "$P"unit.slice > /dev/null 2>&1
  systemctl --user revert "$P"made.slice "$P"bare.slice > /dev/null 2>&1
  rm -f "$UNITS_DIR/${P}unit.slice"
  systemctl --user daemon-reload > /dev/null 2>&1
  for node in "$WIDTH" "$DELEG/$P.plain"; do
    [ -d "$node" ] || continue
    find "$node" -mindepth 1 -depth -type d -exec rmdir {} \; 2> /dev/null
    rmdir "$node" 2> /dev/null
  done
  return 0
}
trap cleanup EXIT

slice_dir() { echo "/sys/fs/cgroup$(systemctl --user show -p ControlGroup --value "$1" 2> /dev/null)"; }
kills_of() { if [ -r "$1/memory.events" ]; then awk '$1=="oom_kill"{print $2}' "$1/memory.events"; else echo gone; fi; }
status_of() { systemctl --user show -p ActiveState --value "$1" 2> /dev/null; }
hog_in() { systemd-run --user --scope --quiet --slice="$1" sh -c 'head -c 200000000 /dev/zero | tail > /dev/null' > /dev/null 2>&1; }

# 1a. a slice that was started by name, then two kills in scopes that end
systemctl --user set-property --runtime "$P"made.slice MemoryMax=64M MemorySwapMax=0 > /dev/null 2>&1
systemctl --user start "$P"made.slice
MADE_DIR=$(slice_dir "$P"made.slice)
hog_in "$P"made.slice
MADE_ONE=$(kills_of "$MADE_DIR")
hog_in "$P"made.slice
sleep 3
MADE_TWO=$(kills_of "$MADE_DIR")
MADE_STATUS=$(status_of "$P"made.slice)
MADE_CHILDREN=$(find "$MADE_DIR" -mindepth 1 -type d 2> /dev/null | wc -l)
systemctl --user daemon-reload
MADE_RELOAD=$(kills_of "$MADE_DIR")

# 1b. a slice no one started: it exists only since a scope named it
systemctl --user set-property --runtime "$P"bare.slice MemoryMax=64M MemorySwapMax=0 > /dev/null 2>&1
systemd-run --user --scope --quiet --slice="$P"bare.slice sh -c 'sleep 2; head -c 200000000 /dev/zero | tail > /dev/null; sleep 2' > /dev/null 2>&1 &
sleep 1
BARE_DIR=$(slice_dir "$P"bare.slice)
sleep 2
BARE_ONE=$(kills_of "$BARE_DIR")
wait
sleep 5
BARE_AFTER=$(kills_of "$BARE_DIR")
BARE_STATUS=$(status_of "$P"bare.slice)

# 1c. a slice from a unit file, as rhx init would write one
mkdir -p "$UNITS_DIR"
printf '[Slice]\nMemoryMax=64M\nMemorySwapMax=0\n' > "$UNITS_DIR/${P}unit.slice"
systemctl --user daemon-reload
systemctl --user start "$P"unit.slice
UNIT_DIR=$(slice_dir "$P"unit.slice)
hog_in "$P"unit.slice
sleep 5
UNIT_AFTER=$(kills_of "$UNIT_DIR")
UNIT_STATUS=$(status_of "$P"unit.slice)

# 1d. a plain node rhachet would make itself: user@<uid>.service/<name>/<skill>/kept/<one>
PLAIN="$DELEG/$P.plain"
mkdir -p "$PLAIN"
echo '+memory +pids' > "$PLAIN/cgroup.subtree_control"
mkdir "$PLAIN/skill"
echo '+memory +pids' > "$PLAIN/skill/cgroup.subtree_control"
mkdir "$PLAIN/skill/kept"
echo '+memory +pids' > "$PLAIN/skill/kept/cgroup.subtree_control"
echo 67108864 > "$PLAIN/skill/kept/memory.max"
echo 0 > "$PLAIN/skill/kept/memory.swap.max"
plain_hog() {
  mkdir "$PLAIN/skill/kept/one"
  sh -c 'echo $$ > "$1/cgroup.procs"; head -c 200000000 /dev/zero | tail > /dev/null' _ "$PLAIN/skill/kept/one" > /dev/null 2>&1
  rmdir "$PLAIN/skill/kept/one"
}
PLAIN_SINCE=$(date '+%Y-%m-%d %H:%M:%S')
plain_hog
PLAIN_ONE=$(kills_of "$PLAIN/skill/kept")
PLAIN_MTIME_ONE=$(stat -c %Y "$PLAIN/skill/kept/memory.events")
sleep 3
plain_hog
PLAIN_TWO=$(kills_of "$PLAIN/skill/kept")
PLAIN_MTIME_TWO=$(stat -c %Y "$PLAIN/skill/kept/memory.events")
systemctl --user daemon-reload
systemd-run --user --scope --quiet true > /dev/null 2>&1
sleep 2
PLAIN_RELOAD=$(kills_of "$PLAIN/skill/kept")
PLAIN_CONTROL=$(cat "$PLAIN/skill/kept/cgroup.controllers" 2> /dev/null)
PLAIN_JOURNAL=$(journalctl --user --since "$PLAIN_SINCE" --no-pager -o short-iso 2> /dev/null | grep -ic 'oom')
PLAIN_MTIME='does not move with a kill'
[ "$PLAIN_MTIME_ONE" != "$PLAIN_MTIME_TWO" ] && PLAIN_MTIME='moves with a kill'

# 1e. when it took place: which record a plain user can read
JOURNAL_USER=$(journalctl --user --since '-2 min' --no-pager -o short-iso 2> /dev/null | grep -i 'oom' | tail -n 1 | head -c 200)
JOURNAL_MADE=$(journalctl --user --since '-3 min' --no-pager -o short-iso 2> /dev/null | grep "$P"'made.slice: A process of this unit has been killed by the OOM killer' | cut -d' ' -f1 | tr '\n' ' ')
JOURNAL_KEEPS=$(find /var/log/journal -maxdepth 2 -name "user-$UID_NOW*.journal" 2> /dev/null | wc -l)
JOURNAL_KERNEL=$(journalctl -k --since '-2 min' --no-pager -o short-iso 2> /dev/null | grep -i 'oom-kill' | tail -n 1 | head -c 160)
MTIME=$(stat -c %y "$MADE_DIR/memory.events" 2> /dev/null)

# 2. a cap on child nodes, and many starts at one instant
mkdir "$WIDTH"
echo +memory > "$WIDTH/cgroup.subtree_control"
echo 4 > "$WIDTH/cgroup.max.descendants"
mkdir -p "$PWD/.temp"
GATE="$PWD/.temp/$P.gate"
mkfifo "$GATE"
for i in $(seq "$RACERS"); do
  (
    read -r _ < "$GATE"
    mkdir "$WIDTH/r$i" 2> /dev/null
  ) &
done
sleep 1
: > "$GATE"
sleep 1
kill $(jobs -p) 2> /dev/null
wait 2> /dev/null
rm -f "$GATE"
ADMITTED=$(find "$WIDTH" -mindepth 1 -maxdepth 1 -type d | wc -l)
SAID=$(mkdir "$WIDTH/late" 2>&1 | head -c 240)

# an empty node that no one removed still fills a place
FIRST=$(find "$WIDTH" -mindepth 1 -maxdepth 1 -type d | head -n 1)
sh -c 'echo $$ > "$1/cgroup.procs"; exec true' _ "$FIRST"
POPULATED=$(awk '$1=="populated"{print $2}' "$FIRST/cgroup.events")
CRASH=refused
mkdir "$WIDTH/after-crash" 2> /dev/null && CRASH=admitted
rmdir "$FIRST"
REAP=refused
mkdir "$WIDTH/after-reap" 2> /dev/null && REAP=admitted

# a node that is removed while the kernel still counts pages against it
PAGED="$WIDTH/after-reap"
sh -c 'echo $$ > "$1/cgroup.procs"; head -c 20000000 /dev/zero > "$2"; exec true' _ "$PAGED" "$PWD/.temp/$P.pages"
rmdir "$PAGED"
DYING=$(awk '$1=="nr_dying_descendants"{print $2}' "$WIDTH/cgroup.stat")
DEAD=refused
mkdir "$WIDTH/after-paged" 2> /dev/null && DEAD=admitted
rm -f "$PWD/.temp/$P.pages"

# a node below a run counts too
rmdir "$WIDTH/after-paged" 2> /dev/null
HOST=$(find "$WIDTH" -mindepth 1 -maxdepth 1 -type d | head -n 1)
mkdir "$HOST/callee" 2> /dev/null
NESTED='yes, it fills a place'
mkdir "$WIDTH/after-callee" 2> /dev/null && NESTED=no

# 3. the same cap by four lock files, wherever in the tree a run sits
SLOTS="$XDG_RUNTIME_DIR/$P.slots"
mkdir -p "$SLOTS"
take_slot() {
  local n fd
  for n in 1 2 3 4; do
    exec {fd}> "$SLOTS/slot.$n"
    if flock -n "$fd"; then
      echo "$BASHPID" > "$SLOTS/won.$BASHPID"
      # the work closes the lock's fd, so only the invoker carries the lock
      sleep "$1" {fd}>&-
      return 0
    fi
    exec {fd}>&-
  done
  return 1
}
WORKERS=()
for i in $(seq "$RACERS"); do take_slot 6 & WORKERS+=("$!"); done
sleep 3
LOCK_ADMITTED=$(find "$SLOTS" -name 'won.*' | wc -l)
LOCK_FULL=refused
( take_slot 0 ) && LOCK_FULL=admitted
VICTIM=$(find "$SLOTS" -name 'won.*' | head -n 1)
kill -9 "${VICTIM##*.}" 2> /dev/null
sleep 0.2
LOCK_FREED=refused
( take_slot 0 ) && LOCK_FREED='admitted, with no sweep'
wait 2> /dev/null
rm -f "$SLOTS"/slot.* "$SLOTS"/won.*
rmdir "$SLOTS"

echo "🧮 mech.keeper.count.probe"
echo "   ├─ host = $(uname -r) · $(systemctl --version | head -n 1)"
echo "   ├─ kills counted on the slice, once the killed scope is gone"
echo "   │  ├─ started by name = $MADE_ONE, then $MADE_TWO · $MADE_STATUS, $MADE_CHILDREN children · after a daemon-reload $MADE_RELOAD"
echo "   │  ├─ never started, only named by a scope = $BARE_ONE, then $BARE_AFTER five seconds past its last scope · $BARE_STATUS"
echo "   │  ├─ from a unit file, started = $UNIT_AFTER five seconds later · $UNIT_STATUS"
echo "   │  └─ a plain node of our own = $PLAIN_ONE, then $PLAIN_TWO · after a daemon-reload and a new scope $PLAIN_RELOAD, controllers $PLAIN_CONTROL"
echo "   ├─ when it took place"
echo "   │  ├─ a plain node = $PLAIN_JOURNAL journal lines · the mtime of its memory.events $PLAIN_MTIME"
echo "   │  ├─ the slice started by name, $MADE_TWO kills = journal lines at ${JOURNAL_MADE:-none}"
echo "   │  ├─ the user journal outlives a reboot = $JOURNAL_KEEPS files of this user under /var/log/journal"
echo "   │  ├─ last line of the user journal = ${JOURNAL_USER:-no line}"
echo "   │  ├─ kernel journal = ${JOURNAL_KERNEL:-no line, or no access}"
echo "   │  └─ mtime of memory.events = ${MTIME:-none}"
echo "   ├─ cgroup.max.descendants 4"
echo "   │  ├─ $RACERS starts at one instant = $ADMITTED admitted"
echo "   │  ├─ the refusal says = $SAID"
echo "   │  ├─ an empty node left behind (populated $POPULATED) = the next start is $CRASH; once removed, $REAP"
echo "   │  ├─ a removed node with pages still charged ($DYING not yet freed) = the next start is $DEAD"
echo "   │  └─ a node below a run counts = $NESTED"
echo "   └─ four lock files (flock)"
echo "      ├─ $RACERS starts at one instant = $LOCK_ADMITTED admitted"
echo "      ├─ a start while all four are taken = $LOCK_FULL"
echo "      └─ a start once one invoker is killed -9 = $LOCK_FREED"
