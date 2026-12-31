#!/usr/bin/env bash
######################################################################
# 🧮 hooks.stop.words.probe — may one stop carry a refusal for the clone
#    and a word for the person, in one json?
#
# .what = one -p turn on a small brain, with one Stop hook that answers the
#         first stop by a single json: `decision: block`, a `reason`, and a
#         `systemMessage`, exit 0. then reads the transcript for each of the two
#
# .why  = claude's own docs list both fields, and do not say that a Stop
#         honors both at once. a notice that rests on that is a guess until run
#
# usage:
#   rhx hooks.stop.words.probe
#   rhx hooks.stop.words.probe --brain haiku
#
# guarantee:
#   - spends one short -p turn on a small brain
#   - no hook, role, or boot of this repo is loaded: a temp dir, one settings file
#   - exit 0 = both came through, 1 = one was dropped, or the turn failed, 2 = bad input
######################################################################
set -euo pipefail

BRAIN="haiku"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --brain) BRAIN="${2:-}"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    help|--help|-h) awk 'NR > 2 && /^#/ { sub(/^#+ ?/, ""); print } /^set -euo/ { exit }' "${BASH_SOURCE[0]}"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown argument $1; see --help" >&2; exit 2 ;;
  esac
done
[[ -n "$BRAIN" ]] || { echo "✋ ConstraintError: --brain takes a name" >&2; exit 2; }
command -v claude > /dev/null || { echo "✋ ConstraintError: no claude on PATH" >&2; exit 2; }

DIR=$(mktemp -d)
trap 'rm -rf "$DIR"' EXIT

# the hook: refuses the first stop by one json, and lets the second pass
{
  echo '#!/usr/bin/env bash'
  echo 'payload=$(cat)'
  echo "printf '%s' \"\$payload\" > '$DIR/payload.json'"
  echo "echo stop >> '$DIR/stops'"
  echo "[[ \$(wc -l < '$DIR/stops') -gt 1 ]] && exit 0"
  echo "cat '$DIR/words.json'"
} > "$DIR/stop.sh"
jq -n '{
  decision: "block",
  reason: "before you stop, reply with exactly: MANGO-FOR-THE-CLONE",
  systemMessage: "PAPAYA-FOR-THE-PERSON"
}' > "$DIR/words.json"
jq -n --arg command "bash $DIR/stop.sh" '{
  hooks: {
    Stop: [{ hooks: [{ type: "command", command: $command, timeout: 20 }] }]
  }
}' > "$DIR/settings.json"

# one turn, with no settings but that file
STATUS=0
(
  cd "$DIR"
  claude -p "reply with exactly: HELLO" \
    --model "$BRAIN" \
    --settings "$DIR/settings.json" \
    --setting-sources "" \
    --system-prompt "you answer in as few words as asked." \
    --output-format stream-json --verbose \
    < /dev/null > "$DIR/turn.jsonl" 2> "$DIR/turn.err"
) || STATUS=$?
if [[ "$STATUS" -ne 0 || ! -f "$DIR/payload.json" ]]; then
  echo "💥 MalfunctionError: the turn failed, exit $STATUS, or no stop hook ran" >&2
  tail -n 5 "$DIR/turn.err" >&2
  tail -c 600 "$DIR/turn.jsonl" >&2
  exit 1
fi

# the transcript is the record of what claude made of each field
TRANSCRIPT=$(jq -r '.transcript_path' "$DIR/payload.json")
STOPS=$(wc -l < "$DIR/stops" | tr -d ' ')
CLONE=$(jq -r 'select(.type == "assistant") | .message.content[]? | select(.type == "text") | .text' "$TRANSCRIPT" | grep -c 'MANGO-FOR-THE-CLONE' || :)
PERSON=$(jq -c 'select(tojson | contains("PAPAYA-FOR-THE-PERSON")) | { type, subtype, attachment: .attachment.type? }' "$TRANSCRIPT" | sort -u || :)
LEAKED=$(jq -c 'select(.type == "user")' "$TRANSCRIPT" | grep -c 'PAPAYA-FOR-THE-PERSON' || :)
STREAM=$(jq -c 'select(tojson | contains("PAPAYA-FOR-THE-PERSON")) | { type, subtype }' "$DIR/turn.jsonl" | sort -u || :)

echo "🧮 hooks.stop.words.probe --brain $BRAIN"
echo "   ├─ claude = $(jq -r 'select(.type == "system") | .claude_code_version // empty' "$DIR/turn.jsonl" | sort -u)"
echo "   ├─ stops = $STOPS, the first of them refused by one json"
echo "   ├─ the clone replied to the reason = $CLONE time(s)"
echo "   ├─ the systemMessage, in the transcript = ${PERSON:-none}"
echo "   ├─ the systemMessage, in the stream = ${STREAM:-none}"
echo "   └─ the systemMessage, in a text the clone was sent = $LEAKED time(s)"
rm -f "$TRANSCRIPT"
[[ "$CLONE" -ge 1 && -n "$PERSON" ]] || exit 1
