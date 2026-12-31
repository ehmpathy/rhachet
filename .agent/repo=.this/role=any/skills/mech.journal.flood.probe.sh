#!/usr/bin/env bash
######################################################################
# .what = probe whether one loud run makes the journal drop the words of
#         another
#
# .why  = journald caps how many lines a service may write in 30 s, and may
#         count all that one person runs as one service. a run's own words
#         are kept there, so a loud skill could hide a quiet one's error
#
# usage:
#   rhx mech.journal.flood.probe     ~35 s, some 100,000 short lines
#
# guarantee:
#   - writes only into the journal, under two names of its own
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

LOUD="rhachet-floodprobe-loud-$$"
CALM="rhachet-floodprobe-calm-$$"
count() { journalctl --user --no-pager --quiet --output cat --identifier "$1" | wc -l; }

echo "🔭 mech.journal.flood.probe"
echo "   ├─ $(systemctl --version | head -n 1)"
echo "   ├─ this process is in $(cut -d: -f3 /proc/self/cgroup)"
begun=$(date +%s%N)
seq 1 100000 | systemd-cat --identifier "$LOUD"
echo "   ├─ a loud run wrote 100,000 lines, in $((($(date +%s%N) - begun) / 1000000)) ms"
(for n in 1 2 3 4 5 6 7 8 9 10; do echo "calm $n"; sleep 0.2; done) | systemd-cat --identifier "$CALM"
sleep 1
echo "   │  ├─ of those, the journal has $(count "$LOUD")"
echo "   │  └─ of ten lines of a calm run right after, over 2 s, it has $(count "$CALM")"
sleep 31
(for n in 1 2 3 4 5 6 7 8 9 10; do echo "calm $n"; sleep 0.2; done) | systemd-cat --identifier "$CALM"
sleep 1
echo "   ├─ 34 s later, ten more: it has $(count "$CALM") of 20"
echo "   └─ what the journal itself says of it = $(journalctl --no-pager --quiet --output cat --since '-60s' --identifier systemd-journald 2> /dev/null | tail -n 1)"
exit 0
