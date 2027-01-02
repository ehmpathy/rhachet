#!/usr/bin/env bash
######################################################################
# .what = wait a span of seconds, then exit 0
#
# .why  = a clone that waits on its own subagents has no work of its own,
#         and each stop would boot its route again. one wait in the
#         foreground costs naught, and its subagents report as it ends
#
# usage:
#   rhx await.span --seconds 570
#
# options:
#   --seconds   1 to 590, since a foreground call may take ten minutes
#
# guarantee:
#   - reads and writes naught; exit 2 on bad args
######################################################################
set -euo pipefail

SECONDS_ASKED=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --seconds) SECONDS_ASKED="${2:-}"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -e '1,2d' -e '/^###/Q' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "✋ ConstraintError: unknown option $1" >&2; exit 2 ;;
  esac
done
if ! [[ "$SECONDS_ASKED" =~ ^[1-9][0-9]{0,2}$ ]] || (( SECONDS_ASKED > 590 )); then
  echo "✋ ConstraintError: --seconds takes 1 to 590, as in: rhx await.span --seconds 570" >&2
  exit 2
fi

sleep "$SECONDS_ASKED"
echo "🔧 await.span"
echo "   └─ ${SECONDS_ASKED}s are over"
