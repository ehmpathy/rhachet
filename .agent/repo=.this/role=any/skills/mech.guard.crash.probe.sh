#!/usr/bin/env bash
######################################################################
# .what = probe how a guard that broke ends, and what tells that end from
#         a guard that said no
#
# .why  = a guard says no by exit 2. bash itself, and our own guards'
#         traps, turn a crash into that same 2. so a clone that broke its
#         guard would be told "the guard said no", and could not mend it
#
# usage:
#   rhx mech.guard.crash.probe       ~1 s
#
# guarantee:
#   - writes only under .temp/
#   - exit 0 = probe printed
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

while [ $# -gt 0 ]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,17p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done

ROOT="$(git rev-parse --show-toplevel)"
WORK="$ROOT/.temp/crash.$$"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT

TRAPS='trap '\''code=$?; case $code in 0|2) ;; *) echo "💥 MalfunctionError: the guard broke" >&2; exit 2 ;; esac'\'' EXIT'
printf '%s\n' 'set -euo pipefail' 'if [ 1 = 1 ; then' '  echo hi' > "$WORK/syntax.sh"
printf '%s\n' 'set -euo pipefail' 'nosuchcommand --ok' > "$WORK/unknown.sh"
printf '%s\n' 'set -euo pipefail' "$TRAPS" 'nosuchcommand --ok' > "$WORK/unknown.trapped.sh"
printf '%s\n' 'set -euo pipefail' "$TRAPS" 'if [ 1 = 1 ; then' > "$WORK/syntax.trapped.sh"
printf '%s\n' 'set -euo pipefail' 'echo "$NOT_SET"' > "$WORK/unset.sh"
printf '%s\n' 'set -euo pipefail' 'grep x /no/such/file' > "$WORK/grep.absent.sh"
printf '%s\n' 'set -euo pipefail' 'echo "✋ ConstraintError: no" >&2' 'exit 2' > "$WORK/says.no.sh"

# as the dispatcher runs one: sourced, in a subshell, its stderr in a file
trial() {
  local name="$1" by="$2" code said parses
  if [ "$by" = sourced ]; then ( . "$WORK/$name.sh" ) > /dev/null 2> "$WORK/err"
  else bash "$WORK/$name.sh" > /dev/null 2> "$WORK/err"; fi
  code=$?
  said="$(head -n 1 "$WORK/err")"
  bash -n "$WORK/$name.sh" 2> /dev/null && parses=yes || parses=no
  echo "   │  ├─ $by = exit $code · parses = $parses · says = ${said//$WORK\//}"
}

echo "🔭 mech.guard.crash.probe"
echo "   ├─ $(bash --version | head -n 1)"
for name in syntax syntax.trapped unknown unknown.trapped unset grep.absent says.no; do
  echo "   ├─ $name"
  trial "$name" sourced
  trial "$name" run
done
begun=$(date +%s%N)
for _ in 1 2 3 4 5 6 7 8 9 10; do bash -n "$WORK/says.no.sh"; done
echo "   └─ to ask bash whether a file parses = $((($(date +%s%N) - begun) / 10000)) us"
exit 0
