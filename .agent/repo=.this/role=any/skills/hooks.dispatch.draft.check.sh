#!/usr/bin/env bash
######################################################################
# .what = prove a draft of bin/hooks.dispatch.sh before it goes live:
#         parse it, then run it and the live dispatcher on the same sample
#         events of this repo's manifest, and compare exit and stdout
#
# .why  = this session runs its own hooks through bin/hooks.dispatch.sh;
#         a parse or runtime fault there blocks every tool call. a draft is
#         proven here, then copied over the live file
#
# usage:
#   rhx hooks.dispatch.draft.check --path bin/hooks.dispatch.sh.next
#
# guarantee:
#   - never writes the live file; the trial ledger goes to a temp dir
#   - exit 0 = parses, and every sample event matches the live one
#   - exit 2 = a parse error, a difference (each named), or bad input
######################################################################
set -uo pipefail

path=''
while [[ $# -gt 0 ]]; do
  case "$1" in
    --path) path="${2:-}"; shift 2 ;;
    # rhx passes its own selectors through
    --skill | --repo | --role) shift 2 ;;
    --help | -h)
      echo "usage: rhx hooks.dispatch.draft.check --path <draft>"
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown arg $1" >&2
      echo "   └─ fix = rhx hooks.dispatch.draft.check --path <draft>" >&2
      exit 2
      ;;
  esac
done

if [[ -z "$path" || ! -f "$path" ]]; then
  echo "✋ ConstraintError: --path must name a draft file" >&2
  echo "   ├─ path = ${path:-(none given)}" >&2
  echo "   └─ fix = rhx hooks.dispatch.draft.check --path <draft>" >&2
  exit 2
fi

live='bin/hooks.dispatch.sh'
manifest='.claude/hooks.dispatch.manifest'

echo "🐢 lets see..."
echo ""
echo "🐚 hooks.dispatch.draft.check --path $path"

# parse first: a draft that does not parse is never run
if ! errs="$(bash -n "$path" 2>&1)"; then
  echo "   └─ ✋ does not parse"
  echo "✋ ConstraintError: the draft $path does not parse" >&2
  echo "$errs" | sed 's/^/   ├─ /' >&2
  echo "   └─ fix = repair the line named above; a draft that does not parse is never run" >&2
  exit 2
fi
echo "   ├─ ✨ parses"

# the sample events: a paved command, a read, a stop
trial="$(mktemp -d)"
trap 'rm -rf "$trial"' EXIT
names=(PreToolUse.Bash PreToolUse.Read PreToolUse.Edit Stop)
events=(PreToolUse PreToolUse PreToolUse Stop)
payloads=(
  '{"tool_name":"Bash","tool_input":{"command":"git status"}}'
  '{"tool_name":"Read","tool_input":{"file_path":"package.json"}}'
  '{"tool_name":"Edit","tool_input":{"file_path":"package.json","old_string":"a","new_string":"b"}}'
  '{"stop_hook_active":true}'
)

fails=0
for i in "${!names[@]}"; do
  lo="$(printf '%s' "${payloads[$i]}" | RHACHET_MECH_LEDGER_DIR="$trial/live" bash "$live" "$manifest" "${events[$i]}" 2> /dev/null)"
  lc=$?
  do_="$(printf '%s' "${payloads[$i]}" | RHACHET_MECH_LEDGER_DIR="$trial/draft" bash "$path" "$manifest" "${events[$i]}" 2> /dev/null)"
  dc=$?
  if [[ "$lc" == "$dc" && "$lo" == "$do_" ]]; then
    echo "   ├─ ✨ ${names[$i]} = exit $dc, same stdout"
    continue
  fi
  fails=$((fails + 1))
  echo "   ├─ ✋ ${names[$i]} differs"
  echo "   │  ├─ live = exit $lc, ${#lo} bytes"
  echo "   │  └─ draft = exit $dc, ${#do_} bytes"
done

if (( fails > 0 )); then
  echo "   └─ ✋ $fails of ${#names[@]} sample events differ"
  echo "✋ ConstraintError: the draft differs from the live dispatcher on $fails of ${#names[@]} sample events" >&2
  echo "   └─ fix = keep the draft off $live; repair it until each sample event matches" >&2
  exit 2
fi
echo "   └─ ✨ every sample event matches; safe to copy over $live"
exit 0
