#!/usr/bin/env bash
######################################################################
# .what = put bin/hooks.dispatch.next.sh in the place of
#         bin/hooks.dispatch.sh, and keep it there only if it judges
#         this repo's own events as the old one did
#
# .why  = this repo's hooks run the dispatcher of this very tree. one that
#         won't parse, or that denies by a fault of its own, would deny
#         every tool of whoever wrote it, the cure included. so no hand
#         does the swap: this does it, and undoes it by itself
#
# usage:
#   rhx hooks.dispatch.swap                 # plan: parse, and fire both
#   rhx hooks.dispatch.swap --mode apply    # the same, then swap, and fire once more
#
# guarantee:
#   - the live file is touched only once each part parses, and the next
#     one has judged each event as the live one does
#   - after the swap each event is fired by the path claude has; unless
#     every one is judged as before, the old file is back
#   - the old file is back too where this skill is ended midway
#   - exit 0 = judged alike (and swapped, by apply), 1 = not, and the live
#     file is as it was, 2 = bad input, or there is no next one
######################################################################
set -euo pipefail

MODE="plan"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --mode) MODE="$2"; shift 2 ;;
    --help|-h) awk 'NR > 2 && /^#/ { sub(/^# ?/, ""); print } /^set -euo/ { exit }' "${BASH_SOURCE[0]}" | grep -v '^#*$' || :; exit 0 ;;
    --repo|--role|--skill) shift 2 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; echo "   └─ see = rhx hooks.dispatch.swap --help" >&2; exit 2 ;;
  esac
done
[[ "$MODE" == plan || "$MODE" == apply ]] || { echo "✋ ConstraintError: --mode is plan or apply" >&2; exit 2; }

cd "$(git rev-parse --show-toplevel)"
LIVE="bin/hooks.dispatch.sh"
NEXT="bin/hooks.dispatch.next.sh"
MANIFEST=".claude/hooks.dispatch.manifest"
[[ -f "$NEXT" ]] || { echo "✋ ConstraintError: there is no $NEXT to swap in" >&2; exit 2; }
[[ -f "$MANIFEST" ]] || { echo "✋ ConstraintError: this repo has no $MANIFEST" >&2; echo "   └─ solve = npx rhx init" >&2; exit 2; }

DIR="$PWD/.temp/hooks.dispatch.swap/$$"
mkdir -p "$DIR"
cp -p "$LIVE" "$DIR/live.sh"

# unless it is kept, the live file is as it was, however this ends
KEPT="yes"
put_back() {
  [[ "$KEPT" == yes ]] && return 0
  cp -p "$DIR/live.sh" "$LIVE.old"
  mv "$LIVE.old" "$LIVE"
  KEPT="yes"
}
trap put_back EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP

echo "🔧 hooks.dispatch.swap --mode $MODE"
for part in "$NEXT" bin/hooks.dispatch/*.sh; do
  bash -n "$part" || { echo "💥 MalfunctionError: $part does not parse" >&2; exit 1; }
done
echo "   ├─ each part parses"

# one payload per kind of event, and those tools that a repair needs
EVENTS=(
  'SessionStart|"source":"resume"'
  'UserPromptSubmit|"prompt":"hello"'
  'PreToolUse|"tool_name":"Bash","tool_input":{"command":"pwd"}'
  "PreToolUse|\"tool_name\":\"Read\",\"tool_input\":{\"file_path\":\"$PWD/package.json\"}"
  "PreToolUse|\"tool_name\":\"Edit\",\"tool_input\":{\"file_path\":\"$PWD/$LIVE\",\"old_string\":\"a\",\"new_string\":\"b\"}"
  'PreToolUse|"tool_name":"Bash","tool_input":{"command":"find . -name TRIAL"}'
  'Stop|"stop_hook_active":true'
)

# fire them all by one dispatcher ($1), its exits into a file ($2)
fire_all() {
  local one event code
  : > "$2"
  for one in "${EVENTS[@]}"; do
    event="${one%%|*}"
    code=0
    # no two calls alike: a guard may refuse a command once, and let the very same one pass after
    one="${one//TRIAL/trial.$$.$RANDOM}"
    printf '{"hook_event_name":"%s","session_id":"swap","cwd":"%s",%s}' "$event" "$PWD" "${one#*|}" \
      | timeout 300 bash "$1" "$MANIFEST" "$event" > "$DIR/out" 2> "$DIR/err" || code=$?
    # a word of bash itself, about a file of ours, is a fault that no exit tells
    grep -E 'hooks\.dispatch(\.next)?(\.sh|/[a-z]+\.sh): line [0-9]+: ' "$DIR/err" >&2 && code="fault"
    echo "$code" >> "$2"
  done
}

# are both files of exits the same? say each event either way
judge() {
  local i=0 was is alike="yes" glyph
  while read -r was <&3 && read -r is <&4; do
    glyph="✓"
    [[ "$was" == "$is" ]] || { glyph="✗"; alike="no"; }
    echo "   │  ├─ $glyph ${EVENTS[$i]%%|*}, exit was $was, is $is"
    i=$((i + 1))
  done 3< "$1" 4< "$2"
  echo "   │  └─ alike = $alike"
  [[ "$alike" == yes ]]
}

fire_all "./node_modules/rhachet/$LIVE" "$DIR/exits.live"
fire_all "./node_modules/rhachet/$NEXT" "$DIR/exits.next"
echo "   ├─ the next one, beside the live one"
judge "$DIR/exits.live" "$DIR/exits.next" || { echo "💥 MalfunctionError: not swapped, since the two differ" >&2; exit 1; }
if [[ "$MODE" == plan ]]; then
  echo "   └─ to swap, rhx hooks.dispatch.swap --mode apply"
  exit 0
fi

# a rename, so no event ever reads half a file
KEPT="no"
cp "$NEXT" "$LIVE.new"
chmod --reference="$DIR/live.sh" "$LIVE.new"
mv "$LIVE.new" "$LIVE"
fire_all "./node_modules/rhachet/$LIVE" "$DIR/exits.swapped"
echo "   ├─ in its place, by the path claude has"
judge "$DIR/exits.live" "$DIR/exits.swapped" || { put_back; echo "💥 MalfunctionError: the old one is back, since the two differ" >&2; exit 1; }
KEPT="yes"
rm "$NEXT"
echo "   └─ swapped, and $NEXT is gone; the old one is in ${DIR#"$PWD"/}/live.sh"
