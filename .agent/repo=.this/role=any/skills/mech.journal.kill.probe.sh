#!/usr/bin/env bash
######################################################################
# .what = probe the line that this user's journal gets as the kernel ends
#         a process in a keeper's box: its fields, how late it lands, and
#         whether a second kill soon after has a line of its own
#
# .why  = the kernel counts a kill and has no time for it. a strike takes
#         its time, and its name, from that line, so a reader must know by
#         which field to ask, and what to do where the line isn't there yet
#
# usage:
#   rhx mech.journal.kill.probe         ~8 s
#
# guarantee:
#   - makes only a slice named rhachetkill<pid>, capped at 32 MiB, and
#     removes it
#   - exit 0 = probe printed, 2 = host unfit
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

while [ $# -gt 0 ]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,18p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done
systemctl --user show-environment > /dev/null 2>&1 || { echo "✋ ConstraintError: no systemd user manager answers" >&2; exit 2; }

SLICE="rhachetkill$$.slice"
DROP="$HOME/.config/systemd/user/$SLICE.d"
BOX=""
cleanup() {
  [ -n "$BOX" ] && echo 1 > "$BOX/cgroup.kill" 2> /dev/null
  sleep 0.1
  [ -n "$BOX" ] && rmdir "$BOX/a" > /dev/null 2>&1
  systemctl --user stop "$SLICE" > /dev/null 2>&1
  rm -rf "$DROP"
  systemctl --user daemon-reload > /dev/null 2>&1
  return 0
}
trap cleanup EXIT

mkdir -p "$DROP"
printf '[Slice]\nMemoryMax=32M\nMemorySwapMax=0\n' > "$DROP/box.conf"
systemctl --user daemon-reload
systemctl --user start "$SLICE"
BOX="/sys/fs/cgroup$(systemctl --user show -p ControlGroup --value "$SLICE")"
echo "+memory" > "$BOX/cgroup.subtree_control"
mkdir -p "$BOX/a"

kills() { awk '$1=="oom_kill"{print $2}' "$BOX/memory.events"; }
lines_by() { journalctl --user --boot --no-pager --quiet --output cat "$1=$SLICE" 2> /dev/null | grep -c 'OOM killer'; }
hog() { sh -c 'echo $$ > "$1/cgroup.procs"; exec tail /dev/zero' _ "$BOX/a" > /dev/null 2>&1; }

# one kill, and how long till a line of it is there
hog
SINCE=$(date +%s%3N)
LATE="no line within 5 s"
for _ in $(seq 100); do
  if [ "$(lines_by USER_UNIT)" -gt 0 ] || [ "$(lines_by UNIT)" -gt 0 ]; then LATE="$(( $(date +%s%3N) - SINCE )) ms"; break; fi
  sleep 0.05
done
KILLS_ONE=$(kills)
FIELDS=$(journalctl --user --boot --no-pager --quiet --output verbose --since '-1 min' 2> /dev/null | grep -B 40 -A 40 "$SLICE" | grep -E '^ +(MESSAGE|MESSAGE_ID|UNIT|USER_UNIT|_SYSTEMD_USER_UNIT)=' | grep -v 'Created slice\|Removed slice' | sort -u | tail -n 12)

# two more, half a second apart
hog
sleep 0.5
hog
sleep 3
LINES_ALONE=$(lines_by USER_UNIT)
KILLS_ALONE=$(kills)

# one more, with another process up in there; and then with that one gone
mkdir -p "$BOX/b"
sh -c 'echo $$ > "$1/cgroup.procs"; exec sleep 30' _ "$BOX/b" > /dev/null 2>&1 &
sleep 0.3
hog
sleep 3
LINES_BESIDE=$(lines_by USER_UNIT)
echo 1 > "$BOX/b/cgroup.kill"
sleep 1
LINES_GONE=$(lines_by USER_UNIT)
rmdir "$BOX/b"

echo "🔭 mech.journal.kill.probe"
echo "   ├─ $(systemctl --version | head -1)"
echo "   ├─ the first kill, counted $KILLS_ONE, has its line after = $LATE"
echo "   ├─ lines by USER_UNIT = $LINES_ALONE, by UNIT = $(lines_by UNIT), of $KILLS_ALONE kills, each of the one process there"
echo "   ├─ a kill more, beside a process that stays up = $LINES_BESIDE lines after 3 s, of $(kills) kills"
echo "   ├─ once that process is gone too = $LINES_GONE lines"
echo "   └─ the fields near it"
printf '%s\n' "$FIELDS" | sed 's/^ */      ├─ /'
exit 0
