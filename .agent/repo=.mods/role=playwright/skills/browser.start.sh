#!/usr/bin/env bash
######################################################################
# .what = start a persistent browser for test reuse
#
# .why  = enables browser to stay open across test crashes so that:
#         - human can inspect browser state after failure
#         - agent can take screenshots via browser.snapshot.sh
#         - tests can reconnect without cold start
#
# usage:
#   rhx browser.start --mode headfull                   # ghost: off every screen
#   rhx browser.start --mode headfull --as shown        # on your screen
#   rhx browser.start --mode headless
#   rhx browser.start --mode headfull --session test1   # named session
#   rhx browser.start --mode headfull --refresh         # kills prior browser first
#
# output:
#   writes wsEndpoint to .cache/browser.$session/ws-endpoint for auto-discovery
#   writes chromium output to .cache/browser.$session/chromium.log
#   writes the display record to .cache/browser.$session/display.json
#
# guarantee:
#   - browser stays open until killed
#   - tests auto-discover via state file
#   - requires explicit --mode
#   - a headfull browser renders on a per-session Xvfb (ghost) unless
#     --as shown, which adds a mirror window on your screen
#   - --as is validated for every mode, before any process starts
######################################################################

set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/browser.lib.sh"
source "$(dirname "${BASH_SOURCE[0]}")/browser.display.lib.sh"

# handle --help flag
if browser_has_help_flag "$@"; then
  browser_emit_help \
    "browser.start" \
    "start a persistent browser for automation" \
    "browser.start --mode headfull|headless [--as ghost|shown] [--session NAME] [--refresh]" \
    "--help: show this message" \
    "--mode: headfull (a real window) or headless (no window) (required)" \
    "--as: ghost (off every screen, the default) or shown (on your screen; a clone starts ghost, then shows it via browser.display when it needs you); headless ignores it" \
    "--session NAME: browser session name (default: default)" \
    "--refresh: kill the extant browser before a new one starts"
fi

# parse args via named function
browser_get_start_args "$@"

# require explicit mode
if [[ -z "$MODE" ]]; then
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "✋ ConstraintError: --mode required" >&2
  echo "   context: {\"valid\":[\"headfull\",\"headless\"]}" >&2
  echo "   │" >&2
  echo "   └─ usage" >&2
  echo "      ├─ rhx browser.start --mode headfull" >&2
  echo "      └─ rhx browser.start --mode headless" >&2
  exit 2
fi

# named transformer: check if mode is valid
is_mode_valid() {
  [[ "$MODE" == "headfull" || "$MODE" == "headless" ]]
}

if ! is_mode_valid; then
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "✋ ConstraintError: invalid mode" >&2
  echo "   context: {\"given\":\"$MODE\",\"valid\":[\"headfull\",\"headless\"]}" >&2
  echo "   │" >&2
  echo "   └─ usage" >&2
  echo "      ├─ rhx browser.start --mode headfull" >&2
  echo "      └─ rhx browser.start --mode headless" >&2
  exit 2
fi

# validate --as for every mode, before any process starts
if ! is_display_value_valid "$DISPLAY_CHOICE"; then
  browser_display_fail_invalid "$DISPLAY_CHOICE"
fi

# headless draws no window, so it ignores a valid --as
if [[ "$MODE" == "headless" ]]; then
  DISPLAY_CHOICE="none"
fi

# check each display precondition before any process starts
if [[ "$MODE" == "headfull" ]]; then
  browser_display_require_xvfb
fi
if [[ "$DISPLAY_CHOICE" == "shown" ]]; then
  browser_display_require_host_screen \
    hint="this host has no X screen; start a ghost, which needs none: rhx browser.start --mode headfull --session $SESSION"
  browser_display_require_mirror_tools
fi

browser_init_session "$SESSION"
mkdir -p "$SESSION_DIR"
browser_display_init

CDP_PORT_CHECK=$(browser_cdp_port)

# named transformer: check if this session's own browser is alive (its record first, else its endpoint)
has_state_file_with_active_browser() {
  is_session_browser_alive
}

# named transformer: check if state file exists but its browser is gone
has_stale_state_file() {
  [[ -f "$WSENDPOINT_FILE" ]] && ! is_session_browser_alive
}

# emit the refusal of a start that finds its session already live
# .note = a live headfull session switches in place, one copy-paste call per state;
#         --refresh would lose its pages
emit_already_active() {
  browser_display_read_record
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "✋ ConstraintError: browser already active" >&2
  echo "   context: {\"session\":\"$SESSION\"}" >&2
  if [[ "$RECORD_MODE" != "headfull" ]]; then
    echo "   hint: use --refresh to kill and restart, or use a different --session" >&2
    return 0
  fi
  local call
  call="$(get_display_cmd_prefix)rhx browser.display set --session $SESSION --as"
  echo "   hint: switch it in place to keep its pages; else --refresh restarts it (pages lost), or use a different --session" >&2
  echo "   │" >&2
  echo "   └─ usage" >&2
  echo "      ├─ $call shown   # on your screen" >&2
  echo "      └─ $call ghost   # off every screen" >&2
}

# named orchestrator: check for active browser and fail if --refresh not specified
check_for_active_browser() {
  if [[ "$REFRESH" == "true" ]]; then
    return 0
  fi
  if has_state_file_with_active_browser; then
    emit_already_active
    exit 2
  fi
  if has_stale_state_file; then
    rm -f "$WSENDPOINT_FILE"
  fi
  # a dead browser may leave its Xvfb or mirror behind; stop what its start made
  # .note = teardown stops only processes this session's record names; a live recorded
  #         chromium (endpoint written or not) was refused above, so none runs on this display
  browser_display_teardown
  browser_display_fail_if_teardown_survived
}

check_for_active_browser

# user data dir for persistent profile (retains session cookies)
USER_DATA_DIR="$SESSION_DIR/profile"
mkdir -p "$USER_DATA_DIR/Default"

CDP_PORT=$(browser_cdp_port)

# write preferences to disable password prompts (only if not present)
PREFS_FILE="$USER_DATA_DIR/Default/Preferences"
if [[ ! -f "$PREFS_FILE" ]]; then
  cat > "$PREFS_FILE" << 'PREFS_EOF'
{
  "credentials_enable_service": false,
  "profile": {
    "password_manager_enabled": false
  },
  "session": {
    "restore_on_startup": 4,
    "startup_urls": []
  }
}
PREFS_EOF
fi

# named transformer: extract port from ws://localhost:PORT/... endpoint URL
extract_port_from_ws_endpoint() {
  local endpoint="$1"
  echo "$endpoint" | sed 's|ws://localhost:\([0-9]*\)/.*|\1|'
}

# named transformer: extract webSocketDebuggerUrl from CDP version JSON
extract_ws_endpoint_from_cdp_json() {
  local cdp_port="$1"
  curl -s --max-time 2 "http://localhost:$cdp_port/json/version" | grep -oP '"webSocketDebuggerUrl"\s*:\s*"\K[^"]+'
}

# named orchestrator: handle refresh by kill of prior browser
# .note = sets REFRESH_PRIOR to what the refresh found, for the start report
REFRESH_PRIOR="no prior browser"
handle_refresh_kill_prior() {
  if [[ "$REFRESH" != "true" ]]; then
    return 0
  fi
  if [[ -f "$DISPLAY_RECORD_FILE" || -f "$WSENDPOINT_FILE" ]]; then
    REFRESH_PRIOR="prior browser and its display stopped"
  fi
  # the prior browser goes first, so no chromium outlives the display it renders on
  # .note = the record decides: kill the recorded chromium by pid (only if still this session's),
  #         endpoint written or not; the port may now belong to another session, so a port kill
  #         is for a prior-version start alone, which recorded no pid
  if [[ -f "$DISPLAY_RECORD_FILE" ]]; then
    browser_display_read_record
    stop_pid_if_alive_as "$RECORD_CHROMIUM_PID" "chrome"
    rm -f "$WSENDPOINT_FILE"
  fi
  if [[ -f "$WSENDPOINT_FILE" ]]; then
    local prior_endpoint prior_port
    prior_endpoint=$(cat "$WSENDPOINT_FILE")
    prior_port=$(extract_port_from_ws_endpoint "$prior_endpoint")
    # .note = the kill lands only on the very browser the endpoint names, never a foreign one on its port
    if [[ -n "$prior_port" ]] && is_endpoint_answered_on_port "$prior_endpoint" "$prior_port"; then
      # .note = || true: fuser exits 1 when no process has the port, which is the goal
      fuser -k "$prior_port/tcp" > /dev/null 2>&1 || true
    fi
    rm -f "$WSENDPOINT_FILE"
  fi

  # then the prior Xvfb and mirror, so none is orphaned
  browser_display_teardown
  browser_display_fail_if_teardown_survived
}

handle_refresh_kill_prior

# named transformer: wait (bounded, 2s) until no process answers on the cdp port
# .note = a killed chromium lets go of its port a beat after the signal
await_cdp_port_free() {
  for _ in $(seq 1 20); do
    is_browser_alive_on_port "$CDP_PORT" || return 0
    sleep 0.1
  done
  return 1
}

# the cdp port must be free: a process this session never recorded (another session whose
# name hashes to the same port, or a by-hand chrome) would answer for the browser we launch
if ! await_cdp_port_free; then
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "✋ ConstraintError: cdp port held by a browser this session did not record" >&2
  echo "   context: {\"session\":\"$SESSION\",\"port\":$CDP_PORT}" >&2
  echo "   hint: if this session runs from another dir, run it from there; its start output names it (to stop: cd <dir> && rhx browser.stop --session $SESSION). else use a different --session; find the holder via: fuser -v $CDP_PORT/tcp" >&2
  exit 2
fi

# a signal mid-launch (ctrl-c, a tool-call timeout) undoes what this start made so far,
# since no record yet names it all; the trap lifts once the start succeeds
# .note = set once the port is free, before the chromium lookup: from here on, no live
#         process the record or port names belongs to another browser, so an undo is safe
XVFB_DISPLAY=""
XVFB_PID=""
CHROMIUM_PID=""
MIRROR_X11VNC_PID=""
MIRROR_VIEWER_PID=""

# stop each process a launch made (mirror included) and drop its record, so a failed start leaves no orphan
# args (named, key=value): chromium_pid xvfb_pid
stop_launch() {
  local chromium_pid="" xvfb_pid=""
  local "$@"
  browser_display_stop_mirror "$MIRROR_X11VNC_PID" "$MIRROR_VIEWER_PID"
  stop_pid_if_alive_as "$chromium_pid" "chrome"
  stop_pid_if_alive_as "$xvfb_pid" "Xvfb"
  rm -f "$XVFB_AUTH_FILE" "$DISPLAY_RECORD_FILE"
}

# report a signal mid-start, then exit 130; the EXIT trap below does the undo
fail_interrupted_start() {
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "✋ ConstraintError: the start was interrupted, so it was undone" >&2
  echo "   context: {\"session\":\"$SESSION\"}" >&2
  echo "   hint: rerun it: $(get_display_cmd_prefix)rhx browser.start --mode $MODE --session $SESSION" >&2
  exit 130
}
trap fail_interrupted_start INT TERM HUP

# every exit before the start completes (a signal, a failure path, a set -e abort) runs this one undo
START_COMPLETED="false"
undo_unfinished_start() {
  [[ "$START_COMPLETED" == "true" ]] && return 0
  stop_launch chromium_pid="$CHROMIUM_PID" xvfb_pid="$XVFB_PID"
  rm -f "$WSENDPOINT_FILE"
}
trap undo_unfinished_start EXIT

# named transformer: extract chromium version from playwright dry-run
get_chromium_version_from_playwright() {
  node "$PLAYWRIGHT_CLI" install chromium --dry-run 2>/dev/null | grep -oP 'chromium-\d+' | head -1
}

# named transformer: find chromium binary in playwright cache
find_chromium_binary() {
  local version="$1"
  if [[ -n "$version" ]]; then
    find ~/.cache/ms-playwright -path "*$version*" -name "chrome" -type f 2>/dev/null | head -1
  else
    find ~/.cache/ms-playwright -name "chrome" -type f 2>/dev/null | head -1
  fi
}

# get playwright's bundled chromium path
# .note = --dry-run is playwright CLI flag, not changeable
CHROMIUM_VERSION=$(get_chromium_version_from_playwright)
CHROMIUM_BIN=$(find_chromium_binary "$CHROMIUM_VERSION")

if [[ -z "$CHROMIUM_BIN" ]]; then
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "✋ ConstraintError: chromium not found" >&2
  echo "   context: {\"version\":\"$CHROMIUM_VERSION\",\"searchPath\":\"~/.cache/ms-playwright\"}" >&2
  echo "   hint: run npx playwright install chromium" >&2
  exit 2
fi

# common flags to suppress notifications and prompts
CHROME_FLAGS=(
  --remote-debugging-port=$CDP_PORT
  --no-first-run
  --no-default-browser-check
  --user-data-dir="$USER_DATA_DIR"      # clean profile (no crash state)
  --disable-infobars                    # suppress "Google API keys" bar
  --disable-session-crashed-bubble      # suppress "Restore pages?" prompt
  --hide-crash-restore-bubble           # another way to suppress restore prompt
  --disable-features=Translate          # suppress translate prompts
  --disable-save-password-bubble        # suppress "Save password?" prompt
  --password-store=basic                # use basic store (no prompts)
)

# extra headless flags for ci/container/root environments
# .why = chrome aborts (core dumped) under root or limited /dev/shm without these
#        - --no-sandbox: sandbox cannot init as root (ci runners)
#        - --disable-dev-shm-usage: avoid crashes from small /dev/shm in containers
HEADLESS_FLAGS=(
  --no-sandbox
  --disable-dev-shm-usage
)

# extra headful flags: the window lives on the session's Xvfb, never on the human's screen
# .why = --ozone-platform=x11 pins chrome to X11, so a wayland session cannot pull it onto the host
#        --disable-notifications stops desktop toasts, which reach the host over dbus
#        --disable-dev-shm-usage: a container grove's small /dev/shm would crash tabs after launch
HEADFULL_FLAGS=(
  --ozone-platform=x11
  --disable-notifications
  --disable-dev-shm-usage
  --window-position=0,0
  --window-size="$BROWSER_VIRTUAL_SCREEN_WIDTH,$BROWSER_VIRTUAL_SCREEN_HEIGHT"
)

# start the virtual display for a headfull browser
if [[ "$MODE" == "headfull" ]]; then
  browser_display_start_xvfb
fi

# launch chromium directly (not via playwright) so it stays alive after skill exits; sets CHROMIUM_PID
# .note = chromium output goes to chromium.log, so a launch failure can name its cause
# .note = the prior log is removed here, so a failure tail never shows a prior run's lines
# .note = a headfull chromium draws on the session's Xvfb, never on the host screen; it gets no
#         session bus either, so no dbus path (a toast, an xdg-open handoff) reaches the host desktop
launch_chromium() {
  rm -f "$CHROMIUM_LOG_FILE"
  if [[ "$MODE" == "headless" ]]; then
    nohup "$CHROMIUM_BIN" --headless "${HEADLESS_FLAGS[@]}" "${CHROME_FLAGS[@]}" > "$CHROMIUM_LOG_FILE" 2>&1 &
    CHROMIUM_PID=$!
    return 0
  fi
  nohup env -u WAYLAND_DISPLAY -u DBUS_SESSION_BUS_ADDRESS DISPLAY="$XVFB_DISPLAY" XAUTHORITY="$XVFB_AUTH_FILE" \
    "$CHROMIUM_BIN" "${HEADFULL_FLAGS[@]}" "${CHROME_FLAGS[@]}" > "$CHROMIUM_LOG_FILE" 2>&1 &
  CHROMIUM_PID=$!
}

launch_chromium

# record what this start made, at once, so a stop finds it even if a later step fails
# .note = a shown start is recorded as ghost until its mirror opens; a mirror failure
#         undoes the whole start (the EXIT trap), record included
DISPLAY_RECORDED="$DISPLAY_CHOICE"
if [[ "$DISPLAY_CHOICE" == "shown" ]]; then DISPLAY_RECORDED="ghost"; fi
browser_display_write_record mode="$MODE" display="$DISPLAY_RECORDED" chromium_pid="$CHROMIUM_PID" \
  xvfb_display="$XVFB_DISPLAY" xvfb_pid="$XVFB_PID"

# named transformer: wait for the cdp port; return 1 at once if chromium exits, or after the bound
# args (named, key=value): cdp_port chromium_pid
# .note = it returns, never exits: the caller owns the cleanup on failure
# .note = a healthy start returns as soon as the port answers; the bound only caps a hang
# .note = the bound is wall-clock (15s), so a slow probe cannot stretch it
wait_for_cdp_until_chromium_exits() {
  local cdp_port="" chromium_pid=""
  local "$@"
  local deadline=$((SECONDS + 15))
  while ((SECONDS < deadline)); do
    # .note = the port must answer while our chromium lives, so no other process answers for it
    if is_browser_alive_on_port "$cdp_port" && ! is_pid_exited "$chromium_pid"; then
      return 0
    fi
    if is_pid_exited "$chromium_pid"; then
      return 1
    fi
    sleep 0.1
  done
  return 1
}

# named transformer: the chromium state a launch failure reports
# args (named, key=value): chromium_pid
get_chromium_launch_state() {
  local chromium_pid=""
  local "$@"
  if is_pid_exited "$chromium_pid"; then
    echo "exited at launch"
    return 0
  fi
  echo "still alive"
}

# named transformer: check if chromium's log says the host denied its sandbox
# .why = a host that restricts unprivileged user namespaces (ubuntu 23.10+ apparmor) kills a
#        sandboxed (headfull) chromium at launch; the fix is a host config, never a lib install
is_sandbox_denied_in_log() {
  [[ -f "$CHROMIUM_LOG_FILE" ]] && grep -q 'No usable sandbox' "$CHROMIUM_LOG_FILE"
}

# named transformer: the recovery hint for a launch failure, by what the launch saw
# args (named, key=value): cause chromium_state
get_launch_failure_hint() {
  local cause="" chromium_state=""
  local "$@"
  if [[ "$chromium_state" == "exited at launch" ]] && is_sandbox_denied_in_log; then
    echo "this host denies chromium's sandbox (unprivileged user namespaces are restricted); a host admin can allow them: sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0"
    return 0
  fi
  if [[ "$chromium_state" == "exited at launch" ]]; then
    echo "chromium quit before its cdp port opened; read the log tail above; a fresh install often lacks system libs: npx playwright install-deps chromium"
    return 0
  fi
  if [[ "$cause" == "chromium cdp port never opened" ]]; then
    echo "chromium hung before its cdp port opened; read the log tail above, then retry; a stuck profile lock clears via: $(get_display_cmd_prefix)rhx browser.stop --session $SESSION"
    return 0
  fi
  echo "a process on the cdp port answered without a ws endpoint; find it via: fuser -v $CDP_PORT/tcp"
}

# emit the launch failure: cause, context, log path, log tail, hint
# args (named, key=value): cause chromium_state
emit_launch_failure() {
  local cause="" chromium_state=""
  local "$@"
  local hint
  hint=$(get_launch_failure_hint cause="$cause" chromium_state="$chromium_state")
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "💥 MalfunctionError: $cause" >&2
  echo "   context: {\"port\":$CDP_PORT,\"session\":\"$SESSION\",\"mode\":\"$MODE\",\"chromium\":\"$chromium_state\"}" >&2
  echo "   log: $CHROMIUM_LOG_FILE" >&2
  emit_log_tail "$CHROMIUM_LOG_FILE"
  echo "   hint: $hint" >&2
}

# named orchestrator: fail a launch that never answered (exit 1)
# args (named, key=value): cause
# .note = the cause is emitted first; the EXIT trap then undoes the start, so a cleanup slip cannot hide it
fail_launch() {
  local cause=""
  local "$@"
  local chromium_state
  chromium_state=$(get_chromium_launch_state chromium_pid="$CHROMIUM_PID")
  emit_launch_failure cause="$cause" chromium_state="$chromium_state"
  exit 1
}

if ! wait_for_cdp_until_chromium_exits cdp_port="$CDP_PORT" chromium_pid="$CHROMIUM_PID"; then
  fail_launch cause="chromium cdp port never opened"
fi

# fetch ws endpoint
# .note = `|| WS_ENDPOINT=""`: grep exits 1 on no match, which must reach fail_launch, not the ERR trap
WS_ENDPOINT=$(extract_ws_endpoint_from_cdp_json "$CDP_PORT") || WS_ENDPOINT=""
if [[ -z "$WS_ENDPOINT" ]]; then
  fail_launch cause="cdp port opened, but gave no ws endpoint"
fi

# write endpoint to state file
mkdir -p "$(dirname "$WSENDPOINT_FILE")"
echo "$WS_ENDPOINT" > "$WSENDPOINT_FILE"

# shown: open the mirror onto the ghost, then record it
# .note = a mirror failure exits 1, and the EXIT trap undoes the whole start: no browser outlives it
if [[ "$DISPLAY_CHOICE" == "shown" ]]; then
  browser_display_start_mirror xvfb_display="$XVFB_DISPLAY" cdp_port="$CDP_PORT" \
    hint="the start was undone, so no browser runs; fix the cause and rerun, or start a ghost: $(get_display_cmd_prefix)rhx browser.start --mode headfull --session $SESSION"
  browser_display_write_record mode="$MODE" display="shown" chromium_pid="$CHROMIUM_PID" \
    xvfb_display="$XVFB_DISPLAY" xvfb_pid="$XVFB_PID" \
    x11vnc_pid="$MIRROR_X11VNC_PID" viewer_pid="$MIRROR_VIEWER_PID" mirror_port="$MIRROR_PORT"
fi

# the record now names all this start made; a later signal leaves a session that stop can find
START_COMPLETED="true"
trap - INT TERM HUP EXIT

echo "🦎 lets get some sun"
echo ""
echo "📽️ browser.start"
echo "   ├─ session: $SESSION"
echo "   ├─ mode: $MODE"
if [[ "$REFRESH" == "true" ]]; then
  echo "   ├─ refresh: $REFRESH_PRIOR"
fi
browser_display_emit_state_lines display="$DISPLAY_CHOICE"
echo "   ├─ port: $CDP_PORT"
echo "   ├─ wsEndpoint: $WS_ENDPOINT"
echo "   ├─ state: $WSENDPOINT_FILE"
echo "   ├─ log: $CHROMIUM_LOG_FILE"
echo "   │"
echo "   ├─ tests will auto-discover and reuse this browser"
echo "   │"
echo "   └─ to stop: $(get_display_cmd_prefix)rhx browser.stop --session $SESSION"
