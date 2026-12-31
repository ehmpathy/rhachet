#!/usr/bin/env bash
######################################################################
# .what = probe whether xpra can take over a bhrowser session's Xvfb,
#         and serve its chrome with no network listener
#
# .why  = browser.share moves from x11vnc to xpra (resize, native
#         windows). before the skill changes, this proves on the box:
#         xpra adopts the extant display, sees chrome's window, opens
#         no tcp or udp port, and leaves Xvfb and chrome alive on exit
#
# usage:
#   rhx xpra.share.probe                     # adopt, verify, then exit xpra
#   rhx xpra.share.probe --session share     # a named bhrowser session
#   rhx xpra.share.probe --keep              # leave xpra up, for an attach
#   rhx xpra.share.probe --exit              # exit a kept xpra, keep the display
#
# guarantee:
#   - never stops Xvfb or chrome; `xpra exit` leaves the display alive
#   - exit 0 = probe printed, 1 = malfunction, 2 = constraint
######################################################################
set -euo pipefail

SESSION="share"
MODE="probe"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --session) SESSION="$2"; shift 2 ;;
    --keep) MODE="keep"; shift ;;
    --exit) MODE="exit"; shift ;;
    --skill|--repo|--role) shift 2 ;;
    *)
      echo "✋ ConstraintError: unknown option: $1" >&2
      echo "   └─ fix: it takes --session <name>, --keep, and --exit" >&2
      exit 2
      ;;
  esac
done

fail_constraint() {
  echo "✋ ConstraintError: $1" >&2
  echo "   hint: $2" >&2
  exit 2
}

# read the session's display record
record=".cache/browser.$SESSION/display.json"
[[ -f "$record" ]] || fail_constraint "no display record at $record" "start one: rhx browser.start --mode headfull --as ghost --session $SESSION"
display=$(grep -oP '"display":":\d+"' "$record" | grep -oP ':\d+')
auth=$(grep -oP '"auth":"[^"]+"' "$record" | sed 's/"auth":"//; s/"$//')
xvfb_pid=$(grep -oP '"xvfb":\{"display":":\d+","pid":\d+' "$record" | grep -oP '\d+$')
chrome_pid=$(grep -oP '"chromiumPid":\d+' "$record" | grep -oP '\d+$')
log_dir="$(pwd)/.cache/browser.$SESSION/xpra"
mkdir -p "$log_dir"
chmod 700 "$log_dir"

echo "📽️ xpra.share.probe --session $SESSION"
echo "   ├─ display = $display (Xvfb pid $xvfb_pid)"
echo "   ├─ chrome pid = $chrome_pid"
echo "   ├─ xpra = $(xpra --version 2>&1 | head -n 1)"

is_xpra_live() { xpra info "$display" > /dev/null 2>&1; }

# exit mode: stop xpra, keep the display
if [[ "$MODE" == "exit" ]]; then
  xpra exit "$display" > "$log_dir/exit.out" 2>&1 || true
  sleep 1
  is_xpra_live && echo "   ├─ ✗ xpra still live on $display" || echo "   ├─ ✓ xpra exited"
  kill -0 "$xvfb_pid" 2> /dev/null && echo "   ├─ ✓ Xvfb alive" || echo "   ├─ ✗ Xvfb gone"
  kill -0 "$chrome_pid" 2> /dev/null && echo "   └─ ✓ chrome alive" || echo "   └─ ✗ chrome gone"
  exit 0
fi

# adopt the display, unless xpra already serves it
if is_xpra_live; then
  echo "   ├─ xpra already serves $display"
else
  XAUTHORITY="$auth" xpra start "$display" --use-display=yes --daemon=yes \
    --log-dir="$log_dir" --pulseaudio=no --notifications=no --systemd-run=no \
    > "$log_dir/start.out" 2>&1 || {
      echo "   └─ ✗ xpra start failed; tail of its output:"
      tail -n 25 "$log_dir/start.out" | sed 's/^/      /'
      exit 1
    }
  for _ in $(seq 1 50); do is_xpra_live && break; sleep 0.2; done
  is_xpra_live || { echo "   └─ ✗ xpra did not come up"; tail -n 25 "$log_dir"/*.log 2> /dev/null | sed 's/^/      /'; exit 1; }
  echo "   ├─ ✓ xpra adopted $display"
fi

# what does xpra see, and where does it listen
xpra info "$display" > "$log_dir/info.out" 2>&1 || true
windows=$(grep -cP '^windows\.\d+\.title=' "$log_dir/info.out" || true)
echo "   ├─ windows seen = $windows"
grep -P '^windows\.\d+\.(title|size)=' "$log_dir/info.out" | head -n 6 | sed 's/^/   │  /' || true
xpra_pids=$(pgrep -u "$(id -u)" -f "xpra start $display" | tr '\n' ' ' || true)
echo "   ├─ xpra pids = ${xpra_pids:-none}"
inet=""
for p in $xpra_pids; do inet+=$(ss -Hlntup 2> /dev/null | grep -F "pid=$p," || true); done
any_xpra=$(ss -Hlntup 2> /dev/null | grep -i xpra || true)
if [[ -z "$inet$any_xpra" ]]; then echo "   ├─ ✓ no tcp or udp listener"; else echo "   ├─ ✗ listeners:"; echo "$inet$any_xpra" | sed 's/^/   │  /'; fi
abstract=$(ss -Hxlp 2> /dev/null | grep -F '@xpra' || true)
[[ -z "$abstract" ]] && echo "   ├─ ✓ no abstract socket" || echo "   ├─ ✗ abstract socket: $abstract"
echo "   ├─ unix sockets"
ls -l "${XDG_RUNTIME_DIR:-/run/user/$(id -u)}/xpra" 2> /dev/null | sed 's/^/   │  /' || true

# keep mode: leave it up for an attach
if [[ "$MODE" == "keep" ]]; then
  echo "   └─ kept: attach from the laptop with xpra attach ssh://$(id -un)@<grove>/${display#:}"
  exit 0
fi

# probe mode: exit xpra, prove the display and chrome survive
xpra exit "$display" > "$log_dir/exit.out" 2>&1 || true
sleep 1
kill -0 "$xvfb_pid" 2> /dev/null && echo "   ├─ ✓ Xvfb alive after xpra exit" || echo "   ├─ ✗ Xvfb gone after xpra exit"
kill -0 "$chrome_pid" 2> /dev/null && echo "   └─ ✓ chrome alive after xpra exit" || echo "   └─ ✗ chrome gone after xpra exit"