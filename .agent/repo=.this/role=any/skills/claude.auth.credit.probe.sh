#!/usr/bin/env bash
######################################################################
# .what = ask one haiku turn on a chosen claude credential, in print
#         or interactive mode, and say whether the api answered it
#
# .why  = a live-brain journey hands a clone two credentials at once:
#         ANTHROPIC_API_KEY (keyrack ehmpathy.test.ANTHROPIC_API_KEY)
#         and the host login (~/.claude/.credentials.json, symlinked
#         into the temp HOME). when a turn is refused for credit, this
#         names which credential, and which mode, is refused
#
# usage:
#   rhx claude.auth.credit.probe --via key
#   rhx claude.auth.credit.probe --via login --mode interactive
#   rhx claude.auth.credit.probe --via both --mode interactive --bin node_modules/.cache/rhachet.test.claude-cli/node_modules/.bin
#
# options:
#   --via   which credential the turn may reach (required)
#             key    ANTHROPIC_API_KEY from keyrack, no login file
#             login  the host ~/.claude/.credentials.json, no api key
#             both   the key and the login, as a journey clone has them
#   --mode  print (default) = one `claude -p` turn
#           interactive     = one turn typed into the tui through a pty,
#                             the key pre-approved and the folder trusted
#   --bin   a dir that holds the claude to run (default: PATH)
#
# guarantee:
#   - the turn runs in a fresh temp HOME outside the repo, with only the
#     credential named; the secret is never printed
#   - one haiku turn: a few cents at most
#   - the interactive mode prints the banner line that names how the
#     session pays, so `both` shows which credential the tui picked
#   - exit 0 = the api answered · exit 1 = the api refused, or the cli
#     failed · exit 2 = bad args, or the credential is absent
######################################################################
set -euo pipefail

VIA=""
MODE="print"
BIN_DIR=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --via) VIA="${2:-}"; shift 2 ;;
    --mode) MODE="${2:-}"; shift 2 ;;
    --bin) BIN_DIR="${2:-}"; shift 2 ;;
    --help|-h) awk 'NR > 2 && /^#/ { sub(/^# ?/, ""); print } /^set -euo/ { exit }' "$0" | grep -v '^#*$' || :; exit 0 ;;
    --skill|--repo|--role) shift 2 ;;
    *) echo "✋ ConstraintError: unknown option: $1" >&2; exit 2 ;;
  esac
done
if [[ "$VIA" != "key" && "$VIA" != "login" && "$VIA" != "both" ]]; then
  echo "✋ ConstraintError: --via must be key, login, or both" >&2
  exit 2
fi
if [[ "$MODE" != "print" && "$MODE" != "interactive" ]]; then
  echo "✋ ConstraintError: --mode must be print or interactive" >&2
  exit 2
fi
if [[ -n "$BIN_DIR" ]]; then
  if [[ ! -x "$BIN_DIR/claude" ]]; then
    echo "✋ ConstraintError: --bin holds no executable claude: $BIN_DIR" >&2
    exit 2
  fi
  export PATH="$(cd "$BIN_DIR" && pwd):$PATH"
fi
# the program itself, never a shell function of the box that wraps it: a grove's calls
#   `systemd-run`, which a skill may not
unset -f claude 2>/dev/null || :
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# a fresh temp HOME outside any repo
#   .note = a HOME inside this repo lets claude find the repo .claude and run its hooks
HOME_PROBE="$(mktemp -d -t claude.auth.credit.probe.XXXXXX)"
trap 'rm -rf "$HOME_PROBE" 2>/dev/null || :' EXIT
mkdir -p "$HOME_PROBE/.claude"

# hand the turn only the credential named
unset ANTHROPIC_API_KEY CLAUDE_CODE_OAUTH_TOKEN CLAUDE_CONFIG_DIR
CRED=""
APPROVED="[]"
if [[ "$VIA" == "key" || "$VIA" == "both" ]]; then
  KEY="$(rhx keyrack get --owner ehmpath --env test --key ANTHROPIC_API_KEY --value 2>/dev/null || :)"
  if [[ -z "$KEY" ]]; then
    echo "✋ ConstraintError: ehmpathy.test.ANTHROPIC_API_KEY is not unlocked" >&2
    echo "   └─ fix: rhx keyrack unlock --owner ehmpath --env test" >&2
    exit 2
  fi
  export ANTHROPIC_API_KEY="$KEY"
  APPROVED="[\"${KEY: -20}\"]"
  CRED="ANTHROPIC_API_KEY = keyrack ehmpathy.test.ANTHROPIC_API_KEY (…${KEY: -4})"
fi
if [[ "$VIA" == "login" || "$VIA" == "both" ]]; then
  LOGIN="$HOME/.claude/.credentials.json"
  if [[ ! -f "$LOGIN" ]]; then
    echo "✋ ConstraintError: no host login at $LOGIN" >&2
    exit 2
  fi
  ln -s "$LOGIN" "$HOME_PROBE/.claude/.credentials.json"
  CRED="${CRED:+$CRED + }host login = $LOGIN"
fi

# the first-run state an enrolled clone carries: onboard done, the key approved, the dir trusted
printf '{ "hasCompletedOnboarding": true, "theme": "dark", "customApiKeyResponses": { "approved": %s, "rejected": [] }, "projects": { "%s": { "hasTrustDialogAccepted": true } } }\n' \
  "$APPROVED" "$HOME_PROBE" > "$HOME_PROBE/.claude.json"

VERSION="$(cd "$HOME_PROBE" && HOME="$HOME_PROBE" claude --version 2>/dev/null || echo unknown)"
BANNER="(print mode draws none)"

# one turn, print mode
if [[ "$MODE" == "print" ]]; then
  set +e
  OUT="$(cd "$HOME_PROBE" && HOME="$HOME_PROBE" claude -p 'reply with exactly OK' --model haiku --output-format json 2>&1)"
  CODE=$?
  set -e
  REPLY="$(printf '%s' "$OUT" | jq -r '.result // empty' 2>/dev/null || :)"
  [[ -n "$REPLY" ]] || REPLY="$(printf '%s' "$OUT" | head -n 3)"
  IS_ERROR="$(printf '%s' "$OUT" | jq -r '.is_error // empty' 2>/dev/null || :)"
  VERDICT="refused"
  if [[ "$CODE" -eq 0 && "$IS_ERROR" != "true" ]]; then VERDICT="answered"; fi
fi

# one turn, interactive mode, through a pty
if [[ "$MODE" == "interactive" ]]; then
  set +e
  OUT="$(HOME="$HOME_PROBE" node "$SKILL_DIR/claude.auth.credit.probe.pty.js" "$(command -v claude)" "$HOME_PROBE")"
  CODE=$?
  set -e
  VERDICT="$(printf '%s' "$OUT" | jq -r '.verdict // "malfunction"' 2>/dev/null || echo malfunction)"
  BANNER="$(printf '%s' "$OUT" | jq -r '.banner // empty' 2>/dev/null || :)"
  REPLY="$(printf '%s' "$OUT" | jq -r '.tail // empty' 2>/dev/null | tr -s ' \r\n' ' ' | tail -c 240)"
fi

echo "🐢 heres the wave..."
echo ""
echo "🐚 claude.auth.credit.probe --via $VIA --mode $MODE"
echo "   ├─ claude = $VERSION"
echo "   ├─ credential = $CRED"
echo "   ├─ banner = $BANNER"
echo "   ├─ exit = $CODE"
echo "   ├─ reply = $REPLY"
if [[ "$VERDICT" == "answered" ]]; then
  echo "   └─ ✨ answered"
  exit 0
fi
echo "   └─ 💥 $VERDICT"
exit 1