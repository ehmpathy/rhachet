#!/usr/bin/env bash
######################################################################
# .what = parse a bash file (`bash -n`) and report whether it parses
#
# .why  = this session runs its own hooks through bin/hooks.dispatch.sh;
#         a parse error there exits 2 on every hook and blocks every tool
#         call. an edit is drafted in a copy, proven here, and only then
#         copied over the live file
#
# usage:
#   rhx bash.parse.check --path bin/hooks.dispatch.sh.next
#
# guarantee:
#   - runs no line of the file: `bash -n` parses only
#   - exit 0 = parses · exit 2 = parse error (its line named) or bad input
######################################################################
set -euo pipefail

path=''
while [[ $# -gt 0 ]]; do
  case "$1" in
    --path) path="${2:-}"; shift 2 ;;
    # rhx passes its own selectors through
    --skill | --repo | --role) shift 2 ;;
    --help | -h)
      echo "usage: rhx bash.parse.check --path <file>"
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown arg $1" >&2
      echo "   └─ fix = rhx bash.parse.check --path <file>" >&2
      exit 2
      ;;
  esac
done

if [[ -z "$path" || ! -f "$path" ]]; then
  echo "✋ ConstraintError: --path must name a file" >&2
  echo "   ├─ path = ${path:-(none given)}" >&2
  echo "   └─ fix = rhx bash.parse.check --path <file>" >&2
  exit 2
fi

echo "🐢 lets see..."
echo ""
echo "🐚 bash.parse.check --path $path"
if errs="$(bash -n "$path" 2>&1)"; then
  echo "   └─ ✨ parses"
  exit 0
fi
echo "   └─ ✋ does not parse"
echo "✋ ConstraintError: $path does not parse" >&2
echo "$errs" | sed 's/^/   ├─ /' >&2
echo "   └─ fix = repair the line named above, then rerun rhx bash.parse.check --path $path" >&2
exit 2
