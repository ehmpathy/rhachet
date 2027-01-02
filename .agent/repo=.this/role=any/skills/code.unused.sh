#!/usr/bin/env bash
######################################################################
# .what = name each export that no code but a test uses
#
# .why  = a review for what no one asked for starts at what no one calls.
#         tsc and biome say naught of an export with no caller
#
# usage:
#   rhx code.unused --under src/domain.operations/mech
#
# options:
#   --under  a dir inside src/ (required)
#
# guarantee:
#   - read only
#   - a name counts as used where any line of src/ or bin/ has it as a whole
#     word: beside its own export, or in another file. a test, test infra,
#     and a line that is all comment count for naught
#   - an sdk entry (src/contract/sdk*, src/index.ts) is a use
#   - exit 0 always on a readable dir; exit 2 on bad args
######################################################################
set -euo pipefail

UNDER=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --under) UNDER="$2"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -e '1,2d' -e '/^###/Q' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "✋ ConstraintError: unknown option: $1" >&2; exit 2 ;;
  esac
done
[[ -n "$UNDER" ]] || { echo "✋ ConstraintError: --under is required, e.g. --under src/domain.operations/mech" >&2; exit 2; }
REPO_ROOT="$(git rev-parse --show-toplevel)"
UNDER_ABS="$(realpath -m "$UNDER")"
[[ "$UNDER_ABS" == "$REPO_ROOT"/src* && -d "$UNDER_ABS" ]] || { echo "✋ ConstraintError: --under must be a dir of src/" >&2; exit 2; }
cd "$REPO_ROOT"

# each file that counts, then in one pass: who exports what, and how many times each word is there
UNUSED="$(
  find src bin -type f \( -name '*.ts' -o -name '*.sh' -o -name 'run*' -o -name 'rhx' \) \
    -not -name '*.test.ts' -not -name '*.bc' -not -path '*/.test/*' -print0 \
    | xargs -0 awk -v under="${UNDER_ABS#"$REPO_ROOT"/}/" '
      /^[[:space:]]*(\*|\/\/|\/\*|#)/ { next }
      {
        line = $0
        if (index(FILENAME, under) == 1 && match(line, /^export (default )?(abstract )?(async )?(const|class|interface|type|enum|function) [A-Za-z_][A-Za-z0-9_]*/)) {
          count = split(substr(line, RSTART, RLENGTH), parts, " ")
          at[parts[count]] = FILENAME
        }
        while (match(line, /[A-Za-z_][A-Za-z0-9_]*/)) {
          seen[substr(line, RSTART, RLENGTH)]++
          line = substr(line, RSTART + RLENGTH)
        }
      }
      END { for (name in at) if (seen[name] < 2) print at[name] "\t" name }
    ' | sort
)"

echo "🔧 code.unused --under $UNDER"
if [[ -z "$UNUSED" ]]; then echo "   └─ each export has a use"; exit 0; fi
COUNT="$(wc -l <<< "$UNUSED")"
echo "   ├─ $COUNT with no use but in a test"
at=0
while IFS=$'\t' read -r file name; do
  at=$((at + 1))
  [[ $at -eq $COUNT ]] && echo "   └─ $name · $file" || echo "   ├─ $name · $file"
done <<< "$UNUSED"
