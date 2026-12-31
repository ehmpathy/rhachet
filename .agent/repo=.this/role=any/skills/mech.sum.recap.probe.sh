#!/usr/bin/env bash
######################################################################
# .what = probe how a new cap gets onto a sum's node that is already
#         there, with a run alive in it
#
# .why  = a cap written in a storm must bind the very next run. a plain
#         node takes a write. a slice is systemd's, and systemd may put
#         back what it had, unless the cap goes in by a way it knows
#
# usage:
#   rhx mech.sum.recap.probe         ~8 s
#
# guarantee:
#   - makes only slices named rhachetrecap<pid>, and removes them
#   - exit 0 = probe printed, 2 = no user manager here
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

while [ $# -gt 0 ]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,16p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done
if ! systemctl --user show-environment > /dev/null 2>&1; then
  echo "✋ ConstraintError: no systemd user manager answers" >&2
  exit 2
fi

SLICE="rhachetrecap$$.slice"
DROP="$HOME/.config/systemd/user/$SLICE.d"
cleanup() {
  systemctl --user stop "$SLICE" > /dev/null 2>&1
  rm -rf "$DROP"
  systemctl --user daemon-reload > /dev/null 2>&1
  return 0
}
trap cleanup EXIT

caps() { mkdir -p "$DROP"; printf '[Slice]\n%s\n' "$1" > "$DROP/box.conf"; }
reads() {
  local file text=""
  for file in memory.max memory.swap.max cpu.max; do text="$text$file $(cat "$NODE/$file" 2> /dev/null || echo none) · "; done
  echo "${text% · }"
}
timed() { local begun; begun=$(date +%s%N); "$@"; echo "$((($(date +%s%N) - begun) / 1000000)) ms"; }

echo "🔭 mech.sum.recap.probe"
echo "   ├─ $(systemctl --version | head -n 1), load $(cut -d' ' -f1 /proc/loadavg)"
caps 'MemoryMax=512M'
systemctl --user daemon-reload
systemctl --user start "$SLICE"
NODE="/sys/fs/cgroup$(systemctl --user show -p ControlGroup --value "$SLICE")"
mkdir -p "$NODE/run"
sleep 60 & kid=$!
echo "$kid" > "$NODE/run/cgroup.procs"
echo "   ├─ made, with a run alive in it = $(reads)"

caps $'MemoryMax=256M\nMemorySwapMax=0\nCPUQuota=200%'
echo "   ├─ its drop-in changed, then daemon-reload = $(timed systemctl --user daemon-reload) · $(reads)"
sleep 0.3
echo "   │  └─ 300 ms later = $(reads)"
echo "   ├─ then start, once more = $(timed systemctl --user start "$SLICE") · $(reads)"

echo 67108864 > "$NODE/memory.max"
echo "   ├─ written by hand, 64 MiB = $(reads)"
systemctl --user daemon-reload
sleep 0.3
echo "   ├─ and after a daemon-reload by someone else = $(reads)"
echo "   └─ the run stood through it all = $(wc -l < "$NODE/run/cgroup.procs") of 1 alive in its node"
kill "$kid" 2> /dev/null
wait "$kid" 2> /dev/null
exit 0
