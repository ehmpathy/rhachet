#!/usr/bin/env bash
######################################################################
# .what = share a live headfull browser with a human on another box,
#         over ssh, as native windows, with no listener on any network
#
# .why  = a human who reaches this box only by ssh (a grove, a cloud host)
#         has no screen here. xpra serves the session's virtual display
#         (its Xvfb) so each of its windows opens as a real window on the
#         human's desktop, resized like any local app; the human's ssh key
#         is the only gate:
#         - on the browser's box, xpra adopts the extant Xvfb and listens
#           only on an owner-only unix socket; no tcp, no udp, no abstract
#         - on the human's box, `xpra attach ssh://…` reaches that socket
#           through one ssh session, and opens no port of its own
#
# usage:
#   on the box with the browser:
#     rhx browser.share set [--session NAME] [--open <path|url>]...
#     rhx browser.share get [--session NAME]
#     rhx browser.share del [--session NAME]
#   on the human's own box:
#     rhx browser.share get <user@host> [--session NAME]   # attach
#     rhx browser.share del <user@host> [--session NAME]   # detach
#
# guarantee:
#   - installs naught; an absent tool is named, with its install command
#   - no tcp or udp port opens, and no abstract socket; the kernel is read
#     on every run to confirm it, and any failed check stops the share
#   - del on the browser's box ends xpra only; Xvfb and chrome stay alive
#   - the attach turns off clipboard to the server, file transfer, url and
#     file open, print, sound, webcam, and remote logs
#   - ubuntu only; xpra 7.0 or newer on both boxes
#
# .note = paved here as a mod of bhrowser/playwright; promote upstream
#         once proven (as a third display value beside ghost and shown)
######################################################################

set -euo pipefail
SKILL_DIR="$(dirname "${BASH_SOURCE[0]}")"
source "$SKILL_DIR/browser.lib.sh"
source "$SKILL_DIR/browser.display.lib.sh"

# handle --help flag
if browser_has_help_flag "$@"; then
  browser_emit_help \
    "browser.share" \
    "share a live headfull browser with a human on another box, over ssh, as native windows, with no listener on any network" \
    "browser.share set [--session NAME] [--open <path|url>]... | get [<user@host>] [--session NAME] | del [<user@host>] [--session NAME]" \
    "--help: show this message" \
    "--session NAME: browser session name (default: share)" \
    "--open PATH|URL: open a tab on set; repeat for more; a path becomes a file:// url" \
    "--min-speed N: on set, the floor on encode speed, 1-100 (default: 80); higher is faster and softer; a live share takes it at once, no reattach" \
    "set: start a ghost session if none is live, open each --open, serve its display via xpra, print the get command" \
    "get: on the browser's box, report the share; with <user@host>, on your own box, attach to it" \
    "del: on the browser's box, stop the share (the browser stays); with <user@host>, on your own box, detach" \
    "example: rhx browser.share set --open ./appendix/view.html" \
    "example: rhx browser.share get camper@grove.example.ts.net"
fi

######################################################################
# parse args
######################################################################
SUBCOMMAND=""
SESSION_NAME="share"
MIN_SPEED="80"
OPEN_TARGETS=()
REMOTE=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    get | set | del)
      SUBCOMMAND="$1"
      shift
      ;;
    --session)
      browser_require_flag_value "$1" "${2:-}"
      SESSION_NAME="$2"
      shift 2
      ;;
    --open)
      browser_require_flag_value "$1" "${2:-}"
      OPEN_TARGETS+=("$2")
      shift 2
      ;;
    --min-speed)
      browser_require_flag_value "$1" "${2:-}"
      MIN_SPEED="$2"
      shift 2
      ;;
    # .note = rhx passes its own dispatch flags through; skip them, as every bhrowser parser does
    --repo | --role | --skill | --local | --global)
      shift
      if is_passthrough_value "${1:-}"; then shift; fi
      ;;
    --) shift ;;
    --*)
      browser_fail_unknown_flag "$1" '["--session","--open","--min-speed"]' "run with --help to see each flag"
      ;;
    *@*)
      REMOTE="$1"
      shift
      ;;
    *) shift ;;
  esac
done

if [[ "$SUBCOMMAND" != "set" && "$SUBCOMMAND" != "get" && "$SUBCOMMAND" != "del" ]]; then
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "✋ ConstraintError: get, set, or del required" >&2
  echo "   context: {\"valid\":[\"get\",\"set\",\"del\"]}" >&2
  echo "   │" >&2
  echo "   └─ usage" >&2
  echo "      ├─ rhx browser.share set --open ./page.html" >&2
  echo "      ├─ rhx browser.share get" >&2
  echo "      └─ rhx browser.share del" >&2
  exit 2
fi

if [[ -n "$REMOTE" && "$SUBCOMMAND" == "set" ]]; then
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "✋ ConstraintError: set runs on the box with the browser, never on a remote" >&2
  echo "   context: {\"remote\":\"$REMOTE\"}" >&2
  echo "   hint: run set on that box, then here: rhx browser.share get $REMOTE" >&2
  exit 2
fi

browser_init_session "$SESSION_NAME"
browser_display_init
SHARE_LOG_DIR="$SESSION_DIR/share"
ATTACH_LOG_FILE="$SESSION_DIR/share.attach.log"

# the channels a share never needs; each is a path from one box into the other
XPRA_CHANNELS_OFF=(
  --clipboard-direction=to-client --file-transfer=no --open-url=no --open-files=no
  --printing=no --speaker=off --microphone=off --webcam=no --notifications=no
)
# the server-side video encoders (vp8, vp9, h264, av1); without them motion ships as stills
# .note = xpra-codecs-extras has no encoder (avif, an hevc decoder, a pytorch module); never require it
XPRA_VIDEO_CODEC_PACKAGES="xpra-codecs"
XPRA_INSTALL_HINT="add the signed xpra.org repo, then install it: sudo wget -O /usr/share/keyrings/xpra.asc https://xpra.org/xpra.asc && sudo wget -O /etc/apt/sources.list.d/xpra.sources https://raw.githubusercontent.com/Xpra-org/xpra/master/packaging/repos/\$(lsb_release -cs)/xpra.sources && sudo apt update && sudo apt install"

######################################################################
# named transformers
######################################################################

# fail with a ConstraintError: what, then a hint
fail_constraint() {
  local what="$1"
  local hint="$2"
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "✋ ConstraintError: $what" >&2
  echo "   hint: $hint" >&2
  exit 2
}

# xpra must be on PATH, at 7.0 or newer; name the install where it is not
# .note = 7.0 is the floor that carries every fix in xpra's SECURITY.md, the client-side ones too
assert_xpra_present() {
  local packages="$1"
  local version major
  command -v xpra > /dev/null 2>&1 ||
    fail_constraint "xpra is required on this box, and is absent" "$XPRA_INSTALL_HINT $packages"
  version=$(xpra --version 2>&1 | head -n 1 | grep -oP 'v\K[0-9]+(\.[0-9]+)*' || true)
  major="${version%%.*}"
  [[ -n "$major" && "$major" -ge 7 ]] ||
    fail_constraint "xpra 7.0 or newer is required; this box has ${version:-an unknown version}" \
      "$XPRA_INSTALL_HINT $packages"
}

# the owner-only dir under this user's runtime dir, where the share's pointer lives
# .note = $XDG_RUNTIME_DIR is a 0700 tmpfs this user owns, set by systemd at login
get_owner_only_dir() {
  local base="${XDG_RUNTIME_DIR:-}"
  if [[ -z "$base" || ! -d "$base" || ! -O "$base" ]]; then
    fail_constraint "no owner-only runtime dir (XDG_RUNTIME_DIR='$base')" \
      "run from a login session (ssh in as $(id -un)), where systemd sets XDG_RUNTIME_DIR"
  fi
  local dir="$base/browser.share"
  (umask 077 && mkdir -p "$dir")
  chmod 700 "$dir"
  echo "$dir"
}

# the pointer names the display a session's share serves; a remote get reads it over ssh
get_pointer_path() {
  echo "$(get_owner_only_dir)/$SESSION.display"
}

get_path_mode_owner() {
  stat -c '%a %U' "$1" 2> /dev/null || echo "absent"
}

# .note = bounded: `xpra info` on a dead display can hang for many seconds
is_xpra_live_on() {
  timeout 5 xpra info "$1" > /dev/null 2>&1
}

# drop the xauth path xpra saved for a display it no longer serves
# .why = xpra keeps the key file path per display number, across servers, and prefers it over
#        XAUTHORITY. display numbers are reused, so a fresh Xvfb on :1 was opened with the key of
#        whichever session last shared :1, and refused: "Invalid MIT-MAGIC-COOKIE-1 key"
# .note = call it only where no xpra serves the display; the file names a path, never a key
del_stale_xpra_xauth_path() {
  local display="$1"
  rm -f "${XDG_RUNTIME_DIR:?}/xpra/${display#:}/xauthority"
}

# wait (bounded, 20s) until xpra serves the display; return 1 if it never does
await_xpra_live_on() {
  local deadline=$((SECONDS + 20))
  while ((SECONDS < deadline)); do
    is_xpra_live_on "$1" && return 0
    sleep 0.2
  done
  return 1
}

get_xpra_server_pids() {
  pgrep -u "$(id -u)" -f "xpra start $1( |$)" || true
}

# each failed security check, one per line; empty when every check passes
get_share_failures() {
  local display="$1"
  local pointer="$2"
  local pid listeners abstract sockdir mode group members
  is_xpra_live_on "$display" || echo "xpra serves no session on $display"
  for pid in $(get_xpra_server_pids "$display"); do
    listeners=$(ss -Hlntup 2> /dev/null | grep -F "pid=$pid," || true)
    [[ -z "$listeners" ]] || echo "xpra $pid listens on the network: $listeners"
  done
  listeners=$(ss -Hlntup 2> /dev/null | grep -i '"xpra' || true)
  [[ -z "$listeners" ]] || echo "an xpra process listens on the network: $listeners"
  abstract=$(ss -Hxlp 2> /dev/null | grep -F '@xpra' || true)
  [[ -z "$abstract" ]] || echo "xpra opened an abstract socket, which no file mode guards: $abstract"
  [[ "$(get_path_mode_owner "$pointer")" == "600 $(id -un)" ]] || echo "pointer is not owner-only: $(get_path_mode_owner "$pointer")"
  [[ "$(get_path_mode_owner "$(dirname "$pointer")")" == "700 $(id -un)" ]] || echo "pointer dir is not owner-only"
  # the socket dir may grant its group only where that group is this user's own, with no members
  sockdir="${XDG_RUNTIME_DIR}/xpra/${display#:}"
  if [[ -d "$sockdir" ]]; then
    mode=$(stat -c '%a' "$sockdir")
    group=$(stat -c '%G' "$sockdir")
    members=$(getent group "$group" | cut -d: -f4)
    [[ "${mode: -1}" == "0" ]] || echo "xpra socket dir is open to others: $mode"
    [[ "${mode:1:1}" == "0" || ("$group" == "$(id -un)" && -z "$members") ]] ||
      echo "xpra socket dir is open to group $group, which others share ($members)"
  fi
}

# a path becomes an absolute file:// url; a url stays as given
get_open_url() {
  local target="$1"
  if [[ "$target" =~ ^[a-z]+:// ]]; then
    echo "$target"
    return 0
  fi
  [[ -e "$target" ]] || fail_constraint "--open names no file: $target" \
    "pass a path that exists, or a url with its scheme (https://…)"
  echo "file://$(realpath "$target")"
}

get_attach_pid_file() {
  echo "$(get_owner_only_dir)/${REMOTE//[^A-Za-z0-9._-]/_}.$SESSION.attach.pid"
}

# the local attach pid for a remote and session, if one is live
get_attach_pid() {
  local pid_file pid
  pid_file="$(get_attach_pid_file)"
  [[ -f "$pid_file" ]] || return 0
  pid=$(cat "$pid_file")
  if [[ -r "/proc/$pid/cmdline" ]] && tr '\0' ' ' < "/proc/$pid/cmdline" | grep -qF "attach ssh://$REMOTE/"; then
    echo "$pid"
  fi
}

######################################################################
# named emitters
######################################################################

emit_failures_and_exit() {
  local what="$1"
  local failures="$2"
  local hint="$3"
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "💥 MalfunctionError: $what" >&2
  echo "$failures" | while read -r failure; do echo "   ├─ $failure" >&2; done
  echo "   └─ hint: $hint" >&2
  exit 1
}

emit_share_report() {
  local vibe="$1"
  local display="$2"
  local pointer="$3"
  local host user session_flag="" windows clients
  host=$(hostname -f 2> /dev/null || hostname)
  user=$(id -un)
  if [[ "$SESSION" != "share" ]]; then session_flag=" --session $SESSION"; fi
  xpra info "$display" > "$SHARE_LOG_DIR/info.out" 2>&1 || true
  windows=$(grep -cP '^windows\.\d+\.title=' "$SHARE_LOG_DIR/info.out" || true)
  clients=$(grep -oP '^clients=\K\d+' "$SHARE_LOG_DIR/info.out" || echo 0)
  echo "🦎 $vibe"
  echo ""
  echo "📽️ browser.share $SUBCOMMAND"
  echo "   ├─ session: $SESSION"
  echo "   ├─ display: $display, served by xpra"
  echo "   ├─ windows: $windows"
  echo "   ├─ attached: $clients"
  if [[ "$SUBCOMMAND" == "set" ]]; then echo "   ├─ min speed: $MIN_SPEED"; fi
  # what limits the feel: round trip, and whether video codecs can carry motion
  local rtt video
  rtt=$(grep -oP '^client\.0\.window\.connection\.client\.ping_latency\.50p=\K\d+' "$SHARE_LOG_DIR/info.out" || true)
  video=$(grep -oP '^client\.0\.window\.windows\.\d+\.encodings\.video=\K.*' "$SHARE_LOG_DIR/info.out" | head -n 1 || true)
  if [[ -n "$rtt" ]]; then echo "   ├─ round trip: ${rtt}ms median"; fi
  # .note = no video encoder here: xpra ships each frame of motion as a still, which lags; xpra
  #         loads its codecs at start, so the fix is an install, then a reshare (the browser stays)
  if [[ "$clients" -gt 0 && ( -z "$video" || "$video" == "()" ) ]]; then
    echo "   ├─ ⚠️ no video encoder on this box, so motion ships as still images (laggy)"
    echo "   │  └─ to fix, a human runs on this box, then reshares"
    echo "   │     ├─ sudo apt install $XPRA_VIDEO_CODEC_PACKAGES"
    echo "   │     └─ rhx browser.share del$session_flag && rhx browser.share set$session_flag"
  fi
  echo "   │"
  echo "   ├─ security, read from the kernel just now"
  echo "   │  ├─ ✓ no tcp or udp listener, no abstract socket"
  echo "   │  ├─ ✓ xpra socket dir $(get_path_mode_owner "${XDG_RUNTIME_DIR}/xpra/${display#:}"), no other member"
  echo "   │  ├─ ✓ pointer $(get_path_mode_owner "$pointer"), owner-only"
  echo "   │  └─ so the only way in is ssh as $user; no password exists"
  echo "   │"
  echo "   ├─ on your own box, from a checkout of this repo"
  echo "   │  └─ rhx browser.share get $user@$host$session_flag"
  echo "   │"
  echo "   └─ to stop the share: rhx browser.share del$session_flag"
}

emit_attach_report() {
  local vibe="$1"
  local pid="$2"
  local display="$3"
  local session_flag=""
  if [[ "$SESSION" != "share" ]]; then session_flag=" --session $SESSION"; fi
  echo "🦎 $vibe"
  echo ""
  echo "📽️ browser.share $SUBCOMMAND $REMOTE"
  echo "   ├─ session: $SESSION"
  echo "   ├─ attached: xpra $pid → ssh://$REMOTE/${display#:}"
  echo "   ├─ off: clipboard to the server, file transfer, url and file open, print, sound, webcam, remote logs"
  echo "   ├─ log: $ATTACH_LOG_FILE"
  echo "   │"
  echo "   └─ to detach: close the window, or rhx browser.share del $REMOTE$session_flag"
}

######################################################################
# named orchestrators — on the box with the browser
######################################################################

# fail closed: on any failed check, end xpra (the browser stays) and stop
assert_share_safe() {
  local display="$1"
  local pointer="$2"
  local failures
  failures=$(get_share_failures "$display" "$pointer")
  [[ -z "$failures" ]] && return 0
  xpra exit "$display" > /dev/null 2>&1 || true
  rm -f "$pointer"
  emit_failures_and_exit "the share failed a security check, so it was stopped" "$failures" \
    "read $SHARE_LOG_DIR, then rerun: rhx browser.share set --session $SESSION"
}

handle_share_set() {
  assert_xpra_present "xpra-server xpra-x11 xpra-client"

  # a live headfull session, or a fresh ghost one
  if ! is_session_browser_alive; then
    bash "$SKILL_DIR/browser.start.sh" --mode headfull --as ghost --session "$SESSION" > /dev/null
  fi
  browser_display_read_record
  if [[ "$RECORD_MODE" != "headfull" || -z "$RECORD_XVFB_DISPLAY" ]]; then
    fail_constraint "a headless browser has no display to share (session $SESSION)" \
      "restart it headfull via: rhx browser.start --session $SESSION --mode headfull --refresh"
  fi

  # open each target as a tab
  if [[ ${#OPEN_TARGETS[@]} -gt 0 ]]; then
    local urls_json="[" target sep=""
    for target in "${OPEN_TARGETS[@]}"; do
      urls_json+="$sep\"$(get_open_url "$target")\""
      sep=","
    done
    urls_json+="]"
    local play_file="$SESSION_DIR/share.open.play.ts"
    cat > "$play_file" << PLAY
// .what = open each url in its own tab, and leave the tabs open for the human
export const action = async ({ page }: { page: any }) => {
  const urls: string[] = $urls_json;
  for (const url of urls) {
    const tab = await page.context().newPage();
    await tab.goto(url);
  }
  return { opened: urls.length };
};
PLAY
    bash "$SKILL_DIR/browser.action.sh" --play "$play_file" --session "$SESSION" > /dev/null
  fi

  # serve the display: xpra adopts the extant Xvfb, unless it already serves it
  # .note = --use-display: xpra becomes the window manager of the Xvfb bhrowser made; on
  #         `xpra exit` it leaves, and Xvfb and chrome stay alive
  # .note = --bind=noabstract: the per-user unix socket only; an abstract socket has no file
  #         mode, so only xpra's own credential check would guard it
  # .note = speed over sharpness: a floor on encode speed, so xpra never sinks into slow,
  #         near-lossless encodes (a median of 18 seen over ssh at ~120ms); motion may blur
  [[ "$MIN_SPEED" =~ ^[0-9]+$ && "$MIN_SPEED" -ge 1 && "$MIN_SPEED" -le 100 ]] ||
    fail_constraint "--min-speed must be a whole number from 1 to 100, not '$MIN_SPEED'" \
      "try: rhx browser.share set --min-speed 80"
  local tune=(--min-speed="$MIN_SPEED")
  local display="$RECORD_XVFB_DISPLAY"
  (umask 077 && mkdir -p "$SHARE_LOG_DIR")
  if ! is_xpra_live_on "$display"; then
    del_stale_xpra_xauth_path "$display"
    XAUTHORITY="$(realpath "$XVFB_AUTH_FILE")" xpra start "$display" --use-display=yes --daemon=yes \
      --bind=noabstract --mdns=no --pulseaudio=no --systemd-run=no \
      --log-dir="$(realpath -m "$SHARE_LOG_DIR")" "${XPRA_CHANNELS_OFF[@]}" "${tune[@]}" \
      > "$SHARE_LOG_DIR/start.out" 2>&1 || {
        echo "🦎 cold snap" >&2
        echo "" >&2
        echo "💥 MalfunctionError: xpra did not start on $display" >&2
        tail -n 20 "$SHARE_LOG_DIR/start.out" | sed 's/^/   │  /' >&2
        echo "   └─ hint: the lines above name the cause; full log in $SHARE_LOG_DIR" >&2
        exit 1
      }
    if ! await_xpra_live_on "$display"; then
      echo "🦎 cold snap" >&2
      echo "" >&2
      echo "💥 MalfunctionError: xpra started, but never served $display" >&2
      tail -n 12 "$SHARE_LOG_DIR/server.log" 2> /dev/null | sed 's/^/   │  /' >&2
      echo "   └─ hint: the lines above name the cause; full log in $SHARE_LOG_DIR/server.log" >&2
      exit 1
    fi
  else
    # a live share takes the new floor at once; the attached human keeps their window
    xpra control "$display" min-speed "$MIN_SPEED" > "$SHARE_LOG_DIR/control.out" 2>&1 || {
      echo "🦎 cold snap" >&2
      echo "" >&2
      echo "💥 MalfunctionError: xpra did not take --min-speed $MIN_SPEED on $display" >&2
      tail -n 10 "$SHARE_LOG_DIR/control.out" | sed 's/^/   │  /' >&2
      echo "   └─ hint: restart the share to apply it: rhx browser.share del && rhx browser.share set --min-speed $MIN_SPEED" >&2
      exit 1
    }
  fi

  # the pointer lets a remote get find the display; then read the kernel
  local pointer
  pointer="$(get_pointer_path)"
  (umask 077 && echo "$display" > "$pointer")
  assert_share_safe "$display" "$pointer"
  emit_share_report "into the sun" "$display" "$pointer"
}

handle_share_get() {
  local pointer display
  pointer="$(get_pointer_path)"
  [[ -f "$pointer" ]] || fail_constraint "no share is live for session $SESSION" \
    "start one: rhx browser.share set --session $SESSION"
  assert_xpra_present "xpra-server xpra-x11 xpra-client"
  display=$(cat "$pointer")
  (umask 077 && mkdir -p "$SHARE_LOG_DIR")
  assert_share_safe "$display" "$pointer"
  emit_share_report "rock solid" "$display" "$pointer"
}

handle_share_del() {
  local pointer display="" ended="no share was live"
  pointer="$(get_pointer_path)"
  if [[ -f "$pointer" ]]; then display=$(cat "$pointer"); fi
  if [[ -n "$display" ]] && is_xpra_live_on "$display"; then
    xpra exit "$display" > /dev/null 2>&1 || true
    ended="xpra exited on $display"
  fi
  rm -f "$pointer"
  echo "🦎 suns down"
  echo ""
  echo "📽️ browser.share del"
  echo "   ├─ session: $SESSION"
  echo "   ├─ share: $ended"
  echo "   └─ browser: still live; to stop it: rhx browser.stop --session $SESSION"
}

######################################################################
# named orchestrators — on the human's own box
######################################################################

# reach the remote over ssh and read its share pointer; on failure, name the cause ssh gave
# .note = BatchMode keeps strict host key checks: an unknown host is refused, never trusted on sight
get_remote_display() {
  local out err
  err=$(mktemp)
  if ! out=$(ssh -o BatchMode=yes "$REMOTE" "cat \"\${XDG_RUNTIME_DIR:-/absent}/browser.share/$SESSION.display\" 2> /dev/null || echo absent" 2> "$err"); then
    cat "$err" >&2
    if grep -q 'Host key verification failed' "$err"; then
      rm -f "$err"
      fail_constraint "this box does not know the host key of $REMOTE yet" \
        "connect once by hand, check the fingerprint, and answer yes: ssh $REMOTE true"
    fi
    if grep -q 'Permission denied' "$err"; then
      rm -f "$err"
      fail_constraint "$REMOTE refused your ssh key" \
        "load the key the remote trusts (ssh-add), then check: ssh $REMOTE true"
    fi
    rm -f "$err"
    fail_constraint "ssh to $REMOTE failed" "check that this works first: ssh $REMOTE true"
  fi
  rm -f "$err"
  [[ "$out" =~ ^:[0-9]+$ ]] || fail_constraint "no share is live on $REMOTE for session $SESSION" \
    "run on $REMOTE first: rhx browser.share set --session $SESSION"
  echo "$out"
}

handle_attach_get() {
  assert_xpra_present "xpra-client-gtk3"

  # an attach already live is reported, never doubled
  local pid display
  pid=$(get_attach_pid)
  display=$(get_remote_display)
  if [[ -n "$pid" ]]; then
    emit_attach_report "already basked" "$pid" "$display"
    exit 0
  fi

  # attach through one ssh session, with every channel the share never needs turned off
  # .note = --ssh=ssh: openssh, so known_hosts and the agent apply as they do for ssh itself
  (
    umask 077
    nohup setsid xpra attach "ssh://$REMOTE/${display#:}" --ssh=ssh --splash=no --remote-logging=no \
      "${XPRA_CHANNELS_OFF[@]}" > "$ATTACH_LOG_FILE" 2>&1 &
    echo $! > "$(get_attach_pid_file)"
  )
  pid=$(cat "$(get_attach_pid_file)")

  # the attach stays alive for a few seconds, or it failed; name why
  local _
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    sleep 0.5
    kill -0 "$pid" 2> /dev/null || break
  done
  if ! kill -0 "$pid" 2> /dev/null; then
    rm -f "$(get_attach_pid_file)"
    echo "🦎 cold snap" >&2
    echo "" >&2
    echo "💥 MalfunctionError: xpra attach to $REMOTE ended at once" >&2
    tail -n 15 "$ATTACH_LOG_FILE" | sed 's/^/   │  /' >&2
    echo "   └─ hint: the lines above name the cause; full log in $ATTACH_LOG_FILE" >&2
    exit 1
  fi
  emit_attach_report "into the sun" "$pid" "$display"
}

handle_attach_del() {
  local pid detached="no attach was live"
  pid=$(get_attach_pid)
  if [[ -n "$pid" ]]; then
    kill "$pid" 2> /dev/null || true
    detached="detached xpra $pid"
  fi
  rm -f "$(get_attach_pid_file)"
  echo "🦎 suns down"
  echo ""
  echo "📽️ browser.share del $REMOTE"
  echo "   ├─ session: $SESSION"
  echo "   └─ $detached; the share on $REMOTE stays live"
}

######################################################################
# dispatch
######################################################################
case "$SUBCOMMAND:${REMOTE:+remote}" in
  get:remote) handle_attach_get ;;
  del:remote) handle_attach_del ;;
  get:) handle_share_get ;;
  set:) handle_share_set ;;
  del:) handle_share_del ;;
esac
