#!/usr/bin/env bash
######################################################################
# .what = put each source file in the repo's own format, and say only how
#         many files that changed
#
# .why  = `npm run fix:format` prints some 60 kB of lint warnings that are
#         no part of the format. a brain pays for each byte of them, each time
#
# usage:
#   rhx fix.format.quiet
#
# guarantee:
#   - runs the repo's own `fix:format`, with no flag of its own
#   - its whole output is in .log/ where it failed, and named
#   - exit 0 = formatted; exit 1 = it failed
######################################################################

set -euo pipefail

# the dispatcher's own flags arrive in argv; any other token is refused by name
while [[ $# -gt 0 ]]; do
  case "$1" in
    --repo|--role|--skill)
      shift 2
      ;;
    --help|-h)
      sed -e '1,2d' -e '/^###/Q' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: fix.format.quiet takes no arg, and was given: $1" >&2
      exit 2
      ;;
  esac
done

cd "$(git rev-parse --show-toplevel)"
DIR_LOG=".log/role=any/skill=fix.format.quiet"
mkdir -p "$DIR_LOG"
LOG="$DIR_LOG/last.log"

if ! npm run fix:format > "$LOG" 2>&1; then
  echo "💥 MalfunctionError: the format failed" >&2
  echo "   └─ log = $LOG" >&2
  exit 1
fi

echo "🔧 fix.format.quiet"
echo "   └─ $(grep -E '^Checked [0-9]+ files' "$LOG" | tail -n 1)"
