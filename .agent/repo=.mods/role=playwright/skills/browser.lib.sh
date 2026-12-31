#!/usr/bin/env bash
######################################################################
# .what = shared library for browser skills
#
# .why  = DRY: common session/endpoint/output logic in one place
#
# usage:
#   source "$(dirname "${BASH_SOURCE[0]}")/browser.lib.sh"
#   browser_init_session "mysession"
#   browser_require_endpoint
#   browser_init_output 0
######################################################################

# failloud: trap errors and output exactly why we failed
# .why = set -e kills skill silently; trap makes it loud
trap '_browser_failloud_handler $? $LINENO "$BASH_COMMAND"' ERR

_browser_failloud_handler() {
  local exit_code="$1"
  local line_number="$2"
  local failed_command="$3"
  local skill_file="${BASH_SOURCE[1]:-unknown}"

  echo "" >&2
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "💥 MalfunctionError: command failed" >&2
  echo "   skill: $skill_file" >&2
  echo "   line: $line_number" >&2
  echo "   command: $failed_command" >&2
  echo "   exit_code: $exit_code" >&2
  echo "   hint: read the failed command's own stderr above; for a browser launch, read chromium.log in the session dir" >&2
  echo "" >&2

  exit 1
}

# find the playwright this role ships with, never the one the cwd happens to reach
# .why = a consumer's package manager may nest playwright under this package (pnpm does), so a
#        bare `npx playwright` or `require('playwright')` from the consumer's cwd finds none
# .note = walks up, as node's own resolver does, from two roots; no node spawn:
#         1. this file's real path: the package that ships it
#         2. the real path of the consumer's own link to the package: a modded lib lives
#            outside the package, so its own path reaches no playwright
browser_find_playwright_from() {
  local dir="$1"
  while [[ -n "$dir" && "$dir" != "/" ]]; do
    if [[ -f "$dir/node_modules/playwright/package.json" ]]; then
      echo "$dir/node_modules/playwright"
      return 0
    fi
    dir="$(dirname "$dir")"
  done
  return 1
}
browser_find_package_link_from() {
  local dir="$1"
  while [[ -n "$dir" && "$dir" != "/" ]]; do
    if [[ -d "$dir/node_modules/rhachet-roles-bhrowser" ]]; then
      readlink -f "$dir/node_modules/rhachet-roles-bhrowser"
      return 0
    fi
    dir="$(dirname "$dir")"
  done
  return 1
}
browser_find_playwright_dir() {
  local package_dir
  browser_find_playwright_from "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && return 0
  package_dir="$(browser_find_package_link_from "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")")" ||
    package_dir="$(browser_find_package_link_from "$PWD")" || return 1
  browser_find_playwright_from "$package_dir"
}
if ! PLAYWRIGHT_DIR="$(browser_find_playwright_dir)"; then
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "✋ ConstraintError: playwright not found beside the bhrowser role" >&2
  echo "   hint: reinstall the package that ships this role (pnpm install), then rerun" >&2
  exit 2
fi
PLAYWRIGHT_CLI="$PLAYWRIGHT_DIR/cli.js"
# node -e scripts below require('playwright'); point them at the role's own copy
export NODE_PATH="$(dirname "$PLAYWRIGHT_DIR")${NODE_PATH:+:$NODE_PATH}"

# named transformer: strip ANSI escape codes from output
strip_ansi_codes() {
  sed 's/\x1b\[[0-9;]*m//g'
}

# named transformer: check if arg is a passthrough value (not a flag)
# returns 0 (true) if next arg exists and is not a flag, 1 (false) otherwise
is_passthrough_value() {
  local next_arg="${1:-}"
  [[ -n "$next_arg" && "$next_arg" != --* && "$next_arg" != -* ]]
}

# named transformer: get session hash (first 4 chars of md5)
get_session_hash() {
  local session="$1"
  echo -n "$session" | md5sum | cut -c1-4
}

# named transformer: get absolute tab index from possibly negative index
get_absolute_tab_index() {
  local tab_index="$1"
  local tab_count="$2"
  if [[ "$tab_index" -lt 0 ]]; then
    echo $((tab_count + tab_index))
    return
  fi
  echo "$tab_index"
}

# named transformer: check if tab selection is absent (neither --tab nor --focused)
is_tab_selection_absent() {
  [[ -z "${TAB_INDEX:-}" && -z "${USE_FOCUSED_TAB:-}" ]]
}

# named transformer: check if focused tab index result is invalid
is_invalid_focused_tab_index() {
  local tab_index="$1"
  [[ -z "$tab_index" || "$tab_index" == "-1" ]]
}

# session cache directory (CACHE_ROOT overridable for tests)
browser_init_session() {
  local session="${1:-default}"
  CACHE_ROOT="${CACHE_ROOT:-.cache}"
  SESSION="$session"
  SESSION_DIR="$CACHE_ROOT/browser.$SESSION"
  WSENDPOINT_FILE="$SESSION_DIR/ws-endpoint"
}

# auto-discover browser ws endpoint from state file
browser_discover_endpoint() {
  if [[ -z "${BROWSER_WS_ENDPOINT:-}" && -f "$WSENDPOINT_FILE" ]]; then
    BROWSER_WS_ENDPOINT=$(cat "$WSENDPOINT_FILE")
  fi
}

# named transformer: render a list of names as a json array, e.g. ["xvfb","xauth"]
get_names_as_json_array() {
  local joined
  joined=$(printf '"%s",' "$@")
  echo "[${joined%,}]"
}

# fail loud when curl is absent (exit 2), so a lack of curl never reads as a dead browser
browser_require_curl() {
  if command -v curl > /dev/null 2>&1; then
    return 0
  fi
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "✋ ConstraintError: curl not found" >&2
  echo "   context: {\"absent\":[\"curl\"],\"for\":\"a check of the browser's cdp port\"}" >&2
  echo "   hint: install it via: sudo apt-get install curl" >&2
  exit 2
}

# named transformer: check if a browser answers on a cdp port
# .note = a refused connection is the expected "not alive"; an absent curl fails loud instead
# .note = --max-time: a listener that accepts and never replies reads "not alive" in 1s, never hangs
is_browser_alive_on_port() {
  local port="$1"
  browser_require_curl
  curl -s --max-time 1 "http://localhost:$port/json/version" > /dev/null 2>&1
}

# named transformer: check if the browser on a cdp port is the one a written endpoint names
# args: endpoint (a ws url, as browser.start wrote it), port
# .note = each chromium launch mints a fresh browser id (/devtools/browser/<id>); a match proves
#         the browser on the port is the one that endpoint came from, never a foreign one, so a
#         stale endpoint never licenses a port kill
is_endpoint_answered_on_port() {
  local endpoint="$1"
  local port="$2"
  browser_require_curl
  local browser_id="${endpoint##*/devtools/browser/}"
  [[ -n "$browser_id" && "$browser_id" != "$endpoint" ]] || return 1
  local version_json
  version_json=$(curl -s --max-time 1 "http://localhost:$port/json/version" 2> /dev/null) || return 1
  [[ "$version_json" == *"/devtools/browser/$browser_id\""* ]]
}

# fail loud when a flag that takes a value has none (exit 2)
# .note = a value that starts with -- is the next flag, not a value: `--as --refresh` is a slip
browser_require_flag_value() {
  local flag="$1"
  local value="${2:-}"
  if [[ -n "$value" && "$value" != --* ]]; then
    return 0
  fi
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "✋ ConstraintError: $flag needs a value" >&2
  # name the given value only when one was passed (a slip like `--as --refresh`)
  local given_json=""
  [[ -n "$value" ]] && given_json=",\"given\":\"$value\""
  echo "   context: {\"flag\":\"$flag\"$given_json}" >&2
  echo "   hint: pass a value after it, e.g. $flag <value>; run with --help to see what it takes" >&2
  exit 2
}

# fail loud on a flag the skill does not read (exit 2), so a slip never surfaces as an unrelated error
# args: flag, valid (a json array of the flags the skill reads), hint
browser_fail_unknown_flag() {
  local flag="$1"
  local valid="$2"
  local hint="$3"
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "✋ ConstraintError: $flag is not a flag this skill reads" >&2
  echo "   context: {\"flag\":\"$flag\",\"valid\":$valid}" >&2
  echo "   hint: $hint" >&2
  exit 2
}

# emit a process log's last lines into an error block (stderr), or say the log was empty
# .why  = a bare `log tail:` label with no lines under it reads as a lost tail; `(empty)` says none was written
# .note = `|| true` keeps the primary error, so a tail slip cannot replace it
emit_log_tail() {
  local log_file="$1"
  local tail_lines
  tail_lines=$(tail -n 15 "$log_file" 2> /dev/null || true)
  if [[ -z "${tail_lines//[[:space:]]/}" ]]; then
    echo "   log tail: (empty)" >&2
    return 0
  fi
  echo "   log tail:" >&2
  echo "$tail_lines" | sed 's/^/      /' >&2 || true
}

# fail: no browser for this session (exit 2)
# .note = session state lives under the dir the session started in, but the cdp port is global:
#         a browser that answers on the port, with no state here, is most likely this session
#         run from another dir, so the error names that cause before it suggests a new start
browser_fail_no_browser() {
  local cdp_port
  cdp_port=$(browser_cdp_port)
  if is_browser_alive_on_port "$cdp_port"; then
    echo "🦎 cold snap" >&2
    echo "" >&2
    echo "✋ ConstraintError: this directory holds no record of the session; a browser answers on its port" >&2
    echo "   context: {\"session\":\"$SESSION\",\"port\":$cdp_port,\"dir\":\"$PWD\"}" >&2
    echo "   hint: run it from the directory the session started in; its start output names it (to stop: cd <dir> && rhx browser.stop --session $SESSION). if the port is another session's (two names that hash to one port), use a different --session" >&2
    exit 2
  fi
  echo "🦎 cold snap" >&2
  echo "" >&2
  echo "✋ ConstraintError: no browser found" >&2
  echo "   context: {\"session\":\"$SESSION\"}" >&2
  echo "   hint: start a browser first via: rhx browser.start --session $SESSION --mode headfull" >&2
  exit 2
}

# require BROWSER_WS_ENDPOINT or fail
browser_require_endpoint() {
  browser_discover_endpoint
  if [[ -z "${BROWSER_WS_ENDPOINT:-}" ]]; then
    browser_fail_no_browser
  fi
}

# generate output prefix with timestamp
browser_init_output() {
  local tab_index="$1"
  if [[ -z "${OUTPUT_PREFIX:-}" ]]; then
    ISOTIME=$(date -u +%Y%m%dT%H%M%SZ)
    OUTPUT_PREFIX="$SESSION_DIR/snapshot.$ISOTIME.tab$tab_index"
    mkdir -p "$OUTPUT_PREFIX"
  fi
}

# validate tab index exists
# .note - --tab is ABSOLUTE position in pages array
# .note - --url is VERIFICATION only (not a filter to find tabs)
browser_validate_tab() {
  local tab_index="$1"
  local tab_count node_exit_code
  # .note = capture exit code explicitly (command substitution swallows it)
  tab_count=$(NO_COLOR=1 FORCE_COLOR=0 node --no-warnings -e "
    const { chromium } = require('playwright');

    // named transformer: get page count from browser
    const getPageCount = async (browser) =>
      browser.contexts().flatMap(c => c.pages()).length;

    // named transformer: extract first 3 trace lines from stack (skip message line at index 0)
    const asFirstThreeTraceLines = (stack) => {
      const lines = stack?.split('\\n') || [];
      return lines.slice(1, 4);
    };

    // named transformer: format error stack for tree output
    const formatErrorStack = (stack) => {
      const traceLines = asFirstThreeTraceLines(stack);
      return traceLines.join('\\n      ');
    };

    // named transformer: check if error is connection/constraint error
    const isConnectionError = (error) => {
      const msg = error?.message?.toLowerCase() ?? '';
      return msg.includes('connection refused') || msg.includes('connect') || msg.includes('econnrefused');
    };

    // named transformer: format error with full context for output
    const formatErrorWithContext = (error) => {
      const errorClass = isConnectionError(error) ? 'ConstraintError' : 'MalfunctionError';
      const parts = ['🦎 cold snap', '', (isConnectionError(error) ? '✋ ' : '💥 ') + errorClass + ': browser connection failed'];
      parts.push('   context: ' + JSON.stringify({ message: error.message }));
      parts.push('   hint: verify browser is active via: rhx browser.describe --session $SESSION');
      return parts.join('\\n');
    };

    // named transformer: determine semantic exit code from error type
    const determineExitCodeForError = (error) => {
      // connection error = constraint (caller must start browser) = exit 2
      // other errors = malfunction = exit 1
      return isConnectionError(error) ? 2 : 1;
    };

    (async () => {
      const browser = await chromium.connectOverCDP('$BROWSER_WS_ENDPOINT');
      const count = await getPageCount(browser);
      process.stdout.write(String(count));
      await browser.close();
    // .note = process boundary handler: errors surfaced with full context (not hidden)
    })().catch(err => {
      console.error(formatErrorWithContext(err));
      process.exit(determineExitCodeForError(err));
    });
  " | strip_ansi_codes) || node_exit_code=$?

  # propagate node exit code if it failed
  # .note = node already emitted error to stderr, just propagate code
  if [[ ${node_exit_code:-0} -ne 0 ]]; then
    exit "${node_exit_code}"
  fi

  # compute absolute index via named transformer
  local abs_index
  abs_index=$(get_absolute_tab_index "$tab_index" "$tab_count")

  # validate absolute index is in bounds
  if [[ "$abs_index" -lt 0 || "$abs_index" -ge "$tab_count" ]]; then
    echo "🦎 cold snap" >&2
    echo "" >&2
    echo "✋ ConstraintError: tab not found" >&2
    echo "   context: {\"tabIndex\":$tab_index,\"absoluteIndex\":$abs_index,\"availableTabs\":\"0 to $((tab_count - 1))\"}" >&2
    echo "   hint: run browser.describe to list tabs" >&2
    exit 2
  fi
}

# derive CDP port from a hash of the tree and the session name (9222-9999 range)
# .note = the tree is the dir the session runs from (its records live there), so two trees never share a port
browser_cdp_port() {
  local session="${1:-$SESSION}"
  local hash=$(get_session_hash "$(pwd -P):$session")
  echo $((9222 + (16#$hash % 778)))
}

# get browser.action args
# sets: PLAYBOOK, TAB_INDEX, SESSION
browser_get_action_args() {
  PLAYBOOK=""
  TAB_INDEX="0"
  SESSION="default"
  while [[ $# -gt 0 ]]; do
    case $1 in
      --play) browser_require_flag_value "$1" "${2:-}"; PLAYBOOK="$2"; shift 2 ;;
      --tab) browser_require_flag_value "$1" "${2:-}"; TAB_INDEX="$2"; shift 2 ;;
      --session) browser_require_flag_value "$1" "${2:-}"; SESSION="$2"; shift 2 ;;
      --repo|--role|--skill|--local|--global)
        shift
        if is_passthrough_value "${1:-}"; then shift; fi
        ;;
      --) shift ;;
      *) shift ;;
    esac
  done
}

# get browser.start args
# sets: MODE, SESSION, REFRESH, DISPLAY_CHOICE
browser_get_start_args() {
  MODE=""
  SESSION="default"
  REFRESH=""
  DISPLAY_CHOICE="ghost"
  while [[ $# -gt 0 ]]; do
    case $1 in
      --mode) browser_require_flag_value "$1" "${2:-}"; MODE="$(get_mode_canonical "$2")"; shift 2 ;;
      --session) browser_require_flag_value "$1" "${2:-}"; SESSION="$2"; shift 2 ;;
      --refresh) REFRESH="true"; shift ;;
      --as) browser_require_flag_value "$1" "${2:-}"; DISPLAY_CHOICE="$2"; shift 2 ;;
      # .note = the retired --display is refused by name, so a shown start never turns into a silent ghost
      --display)
        browser_fail_unknown_flag "$1" '["--mode","--session","--refresh","--as"]' \
          "ghost|shown goes after --as, e.g. rhx browser.start --mode headfull --as shown; run with --help to see each flag"
        ;;
      # .note = an unknown arg passes: rhx forwards its own flags, as every parser here allows
      *) shift ;;
    esac
  done
}

# get browser.stop args
# sets: SESSION
browser_get_stop_args() {
  SESSION="default"
  while [[ $# -gt 0 ]]; do
    case $1 in
      --session) browser_require_flag_value "$1" "${2:-}"; SESSION="$2"; shift 2 ;;
      *) shift ;;
    esac
  done
}

# get browser.display args
# sets: SUBCOMMAND, SESSION, DISPLAY_AS
browser_get_display_args() {
  SUBCOMMAND=""
  SESSION="default"
  DISPLAY_AS=""
  while [[ $# -gt 0 ]]; do
    case $1 in
      get|set)
        SUBCOMMAND="$1"
        shift
        ;;
      --session) browser_require_flag_value "$1" "${2:-}"; SESSION="$2"; shift 2 ;;
      --as) browser_require_flag_value "$1" "${2:-}"; DISPLAY_AS="$2"; shift 2 ;;
      --repo|--role|--skill|--local|--global)
        shift
        if is_passthrough_value "${1:-}"; then shift; fi
        ;;
      --) shift ;;
      --*)
        browser_fail_unknown_flag "$1" '["--session","--as"]' \
          "ghost|shown goes after --as, e.g. rhx browser.display set --session NAME --as shown; run with --help to see each flag"
        ;;
      *) shift ;;
    esac
  done
}

# get browser.describe args
# sets: SESSION
browser_get_describe_args() {
  SESSION="default"
  while [[ $# -gt 0 ]]; do
    case $1 in
      --session) browser_require_flag_value "$1" "${2:-}"; SESSION="$2"; shift 2 ;;
      *) shift ;;
    esac
  done
}

# get browser.session main args
# sets: SUBCOMMAND, SESSION, FROM_SOURCE
browser_get_session_main_args() {
  SUBCOMMAND=""
  SESSION=""
  FROM_SOURCE=""
  while [[ $# -gt 0 ]]; do
    case $1 in
      get|set|del)
        SUBCOMMAND="$1"
        shift
        ;;
      --session) browser_require_flag_value "$1" "${2:-}"; SESSION="$2"; shift 2 ;;
      --from) browser_require_flag_value "$1" "${2:-}"; FROM_SOURCE="$2"; shift 2 ;;
      --repo|--role|--skill|--local|--global)
        shift
        if is_passthrough_value "${1:-}"; then shift; fi
        ;;
      --) shift ;;
      *) shift ;;
    esac
  done
}

# get browser.snapshot main args
# sets: SUBCOMMAND, TAB_INDEX, EXPECTED_URL, SESSION, OUTPUT_PREFIX, USE_FOCUSED_TAB
browser_get_snapshot_main_args() {
  SUBCOMMAND=""
  TAB_INDEX=""
  EXPECTED_URL=""
  SESSION="default"
  OUTPUT_PREFIX=""
  USE_FOCUSED_TAB=""
  while [[ $# -gt 0 ]]; do
    case $1 in
      screenshot|screen|html|meta|console|network|storage)
        SUBCOMMAND="$1"
        shift
        ;;
      --tab) browser_require_flag_value "$1" "${2:-}"; TAB_INDEX="$2"; shift 2 ;;
      --focused) USE_FOCUSED_TAB="true"; shift ;;
      --url) browser_require_flag_value "$1" "${2:-}"; EXPECTED_URL="$2"; shift 2 ;;
      --session) browser_require_flag_value "$1" "${2:-}"; SESSION="$2"; shift 2 ;;
      --output) browser_require_flag_value "$1" "${2:-}"; OUTPUT_PREFIX="$2"; shift 2 ;;
      --repo|--role|--skill|--local|--global)
        shift
        if is_passthrough_value "${1:-}"; then shift; fi
        ;;
      --) shift ;;
      *) shift ;;
    esac
  done
}

# get common snapshot subcommand args
# sets: TAB_INDEX, OUTPUT_PREFIX, SESSION, STANDALONE_MODE, AWAIT_STATE, EXPECTED_URL, USE_FOCUSED_TAB
browser_get_snapshot_args() {
  STANDALONE_MODE=""
  AWAIT_STATE=""
  EXPECTED_URL=""
  USE_FOCUSED_TAB=""
  if [[ -z "${TAB_INDEX:-}" ]]; then
    STANDALONE_MODE="true"
    while [[ $# -gt 0 ]]; do
      case $1 in
        --tab) browser_require_flag_value "$1" "${2:-}"; TAB_INDEX="$2"; shift 2 ;;
        --focused) USE_FOCUSED_TAB="true"; shift ;;
        --output) browser_require_flag_value "$1" "${2:-}"; OUTPUT_PREFIX="$2"; shift 2 ;;
        --session) browser_require_flag_value "$1" "${2:-}"; SESSION="$2"; shift 2 ;;
        --await) browser_require_flag_value "$1" "${2:-}"; AWAIT_STATE="$2"; shift 2 ;;
        --url) browser_require_flag_value "$1" "${2:-}"; EXPECTED_URL="$2"; shift 2 ;;
        *) shift ;;
      esac
    done

    # require --tab+--url OR --focused
    if is_tab_selection_absent; then
      echo "🦎 cold snap" >&2
      echo "" >&2
      echo "✋ ConstraintError: --focused OR (--tab + --url) required" >&2
      echo "   hint: use --focused for active tab or --tab N --url 'pattern' for specific tab" >&2
      echo "   │" >&2
      echo "   └─ usage" >&2
      echo "      ├─ rhx browser.snapshot --focused                     # snapshot focused tab" >&2
      echo "      └─ rhx browser.snapshot --tab 0 --url 'example.com'   # snapshot by index" >&2
      exit 2
    fi

    browser_init_session "${SESSION:-default}"
    browser_require_endpoint

    # if --focused, find the focused tab
    if [[ -n "${USE_FOCUSED_TAB:-}" ]]; then
      local find_exit_code get_url_exit_code
      # .note = capture exit code explicitly (command substitution swallows it)
      TAB_INDEX=$(browser_find_focused_tab) || find_exit_code=$?
      # propagate exit code if node command failed
      if [[ ${find_exit_code:-0} -ne 0 ]]; then
        exit "${find_exit_code}"
      fi
      if is_invalid_focused_tab_index "$TAB_INDEX"; then
        echo "🦎 cold snap" >&2
        echo "" >&2
        echo "✋ ConstraintError: no focused tab found" >&2
        echo "   hint: run browser.describe to list tabs or specify --tab N --url pattern" >&2
        exit 2
      fi
      # get the URL of the focused tab for output
      # .note = capture exit code explicitly (command substitution swallows it)
      EXPECTED_URL=$(browser_get_tab_url "$TAB_INDEX") || get_url_exit_code=$?
      # propagate exit code if node command failed
      if [[ ${get_url_exit_code:-0} -ne 0 ]]; then
        exit "${get_url_exit_code}"
      fi
    else
      # require --url with --tab (pit-of-success)
      if [[ -z "${EXPECTED_URL:-}" ]]; then
        echo "🦎 cold snap" >&2
        echo "" >&2
        echo "✋ ConstraintError: --url required with --tab" >&2
        echo "   hint: run browser.describe to find the tab URL" >&2
        echo "   │" >&2
        echo "   └─ usage" >&2
        echo "      ├─ rhx browser.describe                               # find the tab URL" >&2
        echo "      └─ rhx browser.snapshot --focused                     # or use focused tab" >&2
        exit 2
      fi
      browser_validate_tab "$TAB_INDEX"
      browser_verify_tab_url "$TAB_INDEX" "$EXPECTED_URL"
    fi

    browser_init_output "$TAB_INDEX"
  fi
}

# find the focused tab index
browser_find_focused_tab() {
  node --no-warnings -e "
    const { chromium } = require('playwright');

    // named transformer: get all pages from browser
    const getAllPages = (browser) => browser.contexts().flatMap(c => c.pages());

    // named transformer: check if error is expected context/evaluation error
    const isExpectedContextError = (error) => {
      const msg = error?.message?.toLowerCase() ?? '';
      return (
        msg.includes('context') ||
        msg.includes('destroyed') ||
        msg.includes('target closed') ||
        msg.includes('execution context') ||
        msg.includes('navigation')
      );
    };

    // named transformer: check if page has document focus
    const checkPageFocus = async (page) => {
      try {
        return await page.evaluate(() => document.hasFocus());
      } catch (err) {
        if (!isExpectedContextError(err)) throw err; // rethrow unexpected errors
        // expected context error (crashed/navigated) - treat as not focused
        return false;
      }
    };

    // named transformer: find index of focused page
    const findFocusedPageIndex = async (pages) => {
      for (let i = 0; i < pages.length; i++) {
        const hasFocus = await checkPageFocus(pages[i]);
        if (hasFocus) return i;
      }
      // fallback: last page if none focused
      return pages.length - 1;
    };

    // named transformer: extract first 3 trace lines from stack (skip message line at index 0)
    const asFirstThreeTraceLines = (stack) => {
      const lines = stack?.split('\\n') || [];
      return lines.slice(1, 4);
    };

    // named transformer: format error stack for tree output
    const formatErrorStack = (stack) => {
      const traceLines = asFirstThreeTraceLines(stack);
      return traceLines.join('\\n      ');
    };

    // named transformer: check if error is connection/constraint error
    const isConnectionError = (error) => {
      const msg = error?.message?.toLowerCase() ?? '';
      return msg.includes('connection refused') || msg.includes('connect') || msg.includes('econnrefused');
    };

    // named transformer: format error with full context for output
    const formatErrorWithContext = (error) => {
      const errorClass = isConnectionError(error) ? 'ConstraintError' : 'MalfunctionError';
      const parts = ['🦎 cold snap', '', (isConnectionError(error) ? '✋ ' : '💥 ') + errorClass + ': browser connection failed'];
      parts.push('   context: ' + JSON.stringify({ message: error.message }));
      parts.push('   hint: verify browser is active via: rhx browser.describe --session $SESSION');
      return parts.join('\\n');
    };

    // named transformer: determine semantic exit code from error type
    const determineExitCodeForError = (error) => {
      // connection error = constraint (caller must start browser) = exit 2
      // other errors = malfunction = exit 1
      return isConnectionError(error) ? 2 : 1;
    };

    (async () => {
      const browser = await chromium.connectOverCDP('$BROWSER_WS_ENDPOINT');
      const pages = getAllPages(browser);
      const focusedIndex = await findFocusedPageIndex(pages);
      process.stdout.write(String(focusedIndex));
      await browser.close();
    // .note = process boundary handler: errors surfaced with full context (not hidden)
    })().catch(err => {
      console.error(formatErrorWithContext(err));
      process.exit(determineExitCodeForError(err));
    });
  "
}

# get URL of a specific tab
browser_get_tab_url() {
  local tab_index="$1"
  node --no-warnings -e "
    const { chromium } = require('playwright');

    // named transformer: get all pages from browser
    const getAllPages = (browser) => browser.contexts().flatMap(c => c.pages());

    // named transformer: get page at index (handles negative)
    const getPageAtIndex = (pages, index) => {
      const absIndex = index < 0 ? pages.length + index : index;
      return pages[absIndex];
    };

    // named transformer: strip https:// prefix from URL
    const stripHttpsPrefix = (url) => url.replace('https://', '');

    // named transformer: check if error is connection/constraint error
    const isConnectionError = (error) => {
      const msg = error?.message?.toLowerCase() ?? '';
      return msg.includes('connection refused') || msg.includes('connect') || msg.includes('econnrefused');
    };

    // named transformer: format error with full context for output
    const formatErrorWithContext = (error) => {
      const errorClass = isConnectionError(error) ? 'ConstraintError' : 'MalfunctionError';
      const parts = ['🦎 cold snap', '', (isConnectionError(error) ? '✋ ' : '💥 ') + errorClass + ': browser connection failed'];
      parts.push('   context: ' + JSON.stringify({ message: error.message }));
      parts.push('   hint: verify browser is active via: rhx browser.describe --session $SESSION');
      return parts.join('\\n');
    };

    // named transformer: determine semantic exit code from error type
    const determineExitCodeForError = (error) => {
      // connection error = constraint (caller must start browser) = exit 2
      // other errors = malfunction = exit 1
      return isConnectionError(error) ? 2 : 1;
    };

    (async () => {
      const browser = await chromium.connectOverCDP('$BROWSER_WS_ENDPOINT');
      const pages = getAllPages(browser);
      const page = getPageAtIndex(pages, parseInt('$tab_index', 10));
      const url = page ? stripHttpsPrefix(page.url()) : '';
      process.stdout.write(url);
      await browser.close();
    // .note = process boundary handler: errors surfaced with full context (not hidden)
    })().catch(err => {
      console.error(formatErrorWithContext(err));
      process.exit(determineExitCodeForError(err));
    });
  "
}

# verify tab URL matches expected (VERIFICATION, not filter)
# .note - --url is a VERIFICATION KEY to confirm you have the right tab
# .note - --url does NOT search/filter tabs; --tab is the ABSOLUTE index
browser_verify_tab_url() {
  local tab_index="$1"
  local expected_url="$2"
  local actual_url node_exit_code
  # .note = capture exit code explicitly (command substitution swallows it)
  actual_url=$(NO_COLOR=1 FORCE_COLOR=0 node --no-warnings -e "
    const { chromium } = require('playwright');

    // named transformer: get all pages from browser
    const getAllPages = (browser) => browser.contexts().flatMap(c => c.pages());

    // named transformer: get page at index (handles negative)
    const getPageAtIndex = (pages, index) => {
      const absIndex = index < 0 ? pages.length + index : index;
      return pages[absIndex];
    };

    // named transformer: check if error is connection/constraint error
    const isConnectionError = (error) => {
      const msg = error?.message?.toLowerCase() ?? '';
      return msg.includes('connection refused') || msg.includes('connect') || msg.includes('econnrefused');
    };

    // named transformer: format error with full context for output
    const formatErrorWithContext = (error) => {
      const errorClass = isConnectionError(error) ? 'ConstraintError' : 'MalfunctionError';
      const parts = ['🦎 cold snap', '', (isConnectionError(error) ? '✋ ' : '💥 ') + errorClass + ': browser connection failed'];
      parts.push('   context: ' + JSON.stringify({ message: error.message }));
      parts.push('   hint: verify browser is active via: rhx browser.describe --session $SESSION');
      return parts.join('\\n');
    };

    // named transformer: determine semantic exit code from error type
    const determineExitCodeForError = (error) => {
      // connection error = constraint (caller must start browser) = exit 2
      // other errors = malfunction = exit 1
      return isConnectionError(error) ? 2 : 1;
    };

    (async () => {
      const browser = await chromium.connectOverCDP('$BROWSER_WS_ENDPOINT');
      const pages = getAllPages(browser);
      const page = getPageAtIndex(pages, parseInt('$tab_index', 10));
      const url = page ? page.url() : '';
      process.stdout.write(url);
      await browser.close();
    // .note = process boundary handler: errors surfaced with full context (not hidden)
    })().catch(err => {
      console.error(formatErrorWithContext(err));
      process.exit(determineExitCodeForError(err));
    });
  " | strip_ansi_codes) || node_exit_code=$?

  # propagate node exit code if it failed
  # .note = node already emitted error to stderr, just propagate code
  if [[ ${node_exit_code:-0} -ne 0 ]]; then
    exit "${node_exit_code}"
  fi

  # strip https:// prefix from both URLs for comparison
  local actual_url_normalized="${actual_url#https://}"
  local expected_url_normalized="${expected_url#https://}"

  # exact match required (--url is verification, not filter)
  if [[ "$actual_url_normalized" != "$expected_url_normalized" ]]; then
    echo "🦎 cold snap" >&2
    echo "" >&2
    echo "✋ ConstraintError: URL verification failed" >&2
    echo "   context: {\"tab\":$tab_index,\"expected\":\"$expected_url_normalized\",\"actual\":\"$actual_url_normalized\"}" >&2
    echo "   hint: verify you selected the correct tab via: rhx browser.describe --session $SESSION" >&2
    exit 2
  fi
}

# keepalive heartbeat to prevent CDP timeout
browser_keepalive() {
  node --no-warnings -e "
    const { chromium } = require('playwright');

    // named transformer: get all pages from browser
    const getAllPages = (browser) => browser.contexts().flatMap(c => c.pages());

    // named transformer: send heartbeat to page
    const sendHeartbeat = async (page) => {
      await page.evaluate(() => 1);
    };

    // named transformer: check if error is connection/constraint error
    const isConnectionError = (error) => {
      const msg = error?.message?.toLowerCase() ?? '';
      return msg.includes('connection refused') || msg.includes('connect') || msg.includes('econnrefused');
    };

    // named transformer: format error with full context for output
    const formatErrorWithContext = (error) => {
      const errorClass = isConnectionError(error) ? 'ConstraintError' : 'MalfunctionError';
      const parts = ['🦎 cold snap', '', (isConnectionError(error) ? '✋ ' : '💥 ') + errorClass + ': keepalive failed'];
      parts.push('   context: ' + JSON.stringify({ message: error.message }));
      parts.push('   hint: browser may have closed or crashed');
      return parts.join('\\n');
    };

    // named transformer: determine semantic exit code from error type
    const determineExitCodeForError = (error) => {
      // connection error = constraint (caller must restart browser) = exit 2
      // other errors = malfunction = exit 1
      return isConnectionError(error) ? 2 : 1;
    };

    (async () => {
      const browser = await chromium.connectOverCDP('$BROWSER_WS_ENDPOINT');
      const pages = getAllPages(browser);
      if (pages.length > 0) {
        await sendHeartbeat(pages[0]);
      }
      await browser.close();
    // .note = process boundary handler: errors surfaced with full context (not hidden)
    })().catch(err => {
      console.error(formatErrorWithContext(err));
      process.exit(determineExitCodeForError(err));
    });
  "
}

# check if --help flag is present in args
browser_has_help_flag() {
  for arg in "$@"; do
    if [[ "$arg" == "--help" || "$arg" == "-h" ]]; then
      return 0
    fi
  done
  return 1
}

# emit help for a skill
# usage: browser_emit_help "skill-name" "purpose" "usage" "options..."
# options format: "  --flag: description"
browser_emit_help() {
  local skill_name="$1"
  local purpose="$2"
  local usage="$3"
  shift 3

  echo "🦎 lets get some sun..."
  echo ""
  echo "📽️ $skill_name --help"
  echo "   ├─ purpose: $purpose"
  echo "   ├─ usage: $usage"
  echo "   └─ options"

  local last_index=$(($# - 1))
  local i=0
  for option in "$@"; do
    if [[ $i -eq $last_index ]]; then
      echo "      └─ $option"
    else
      echo "      ├─ $option"
    fi
    i=$((i + 1))
  done

  exit 0
}

# lizard vibes output functions
browser_output_header() {
  local skill="$1"
  local vibe="$2"
  echo "🦎 $vibe"
  echo ""
  echo "📽️ $skill"
}

browser_output_field() {
  local prefix="$1"
  local key="$2"
  local value="$3"
  echo "   ${prefix} ${key}: ${value}"
}
