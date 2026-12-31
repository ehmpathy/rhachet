#!/usr/bin/env bash
######################################################################
# .what = probe whether a last line, written by the parent into the stream
#         its child wrote to, tells that no word of the child was dropped
#
# .why  = a keeper's hook may refuse a stop by its words, and those go
#         through the journal, which drops what comes too fast. a last line
#         that is there, though earlier ones are gone, would prove naught
#
# usage:
#   rhx mech.journal.lastline.probe     ~75 s, some 100,000 short lines
#
# guarantee:
#   - writes only into the journal, under names of its own
#   - exit 0 = probe printed, 2 = no journal here
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

while [ $# -gt 0 ]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,17p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done
command -v systemd-cat > /dev/null || { echo "✋ ConstraintError: no systemd-cat, so no journal to ask" >&2; exit 2; }

NAME="rhachet-lastline-$$"
words() { journalctl --user --no-pager --quiet --output cat --identifier "$1"; }

echo "🔭 mech.journal.lastline.probe"
echo "   ├─ $(systemctl --version | head -n 1)"

# order: the child's 50 lines, then the parent's one, on the one stream
good=0
for n in $(seq 1 20); do
  systemd-cat --identifier "$NAME-order-$n" bash -c '(seq 1 50); echo LAST'
done
sleep 1
for n in $(seq 1 20); do
  [ "$(words "$NAME-order-$n" | tail -n 1)" = "LAST" ] && [ "$(words "$NAME-order-$n" | wc -l)" = "51" ] && good=$((good + 1))
done
echo "   ├─ no flood: the last line is behind all 50 others in $good of 20 runs"

# wait for a new window, so each trial below starts fresh
sleep 31

# a flood, and the last line right behind it
systemd-cat --identifier "$NAME-near" bash -c '(seq 1 100000); echo LAST'
sleep 1
echo "   ├─ 100,000 lines, then the last one at once: it has $(words "$NAME-near" | wc -l) lines, LAST among them $(words "$NAME-near" | grep -c '^LAST$')"

# the same stream, still in the lost window, then the last line once that window is past
since=$(date +%s)
systemd-cat --identifier "$NAME-far" bash -c '(seq 1 200); sleep 32; echo LAST'
sleep 1
echo "   ├─ 200 lines within that window, the last one 32 s later: it has $(words "$NAME-far" | wc -l) lines, LAST among them $(words "$NAME-far" | grep -c '^LAST$')"
echo "   ├─ what this user can read of the loss"
echo "   │  ├─ journalctl --user = $(journalctl --user --no-pager --quiet --output cat --since "@$since" MESSAGE_ID=a596d6fe7bfa4994828e72309e95d61e 2>&1 | tail -n 1)"
echo "   │  └─ journalctl = $(journalctl --no-pager --quiet --output cat --since "@$since" MESSAGE_ID=a596d6fe7bfa4994828e72309e95d61e 2>&1 | tail -n 1)"
echo "   └─ groups of this user = $(id -nG)"
exit 0
