#!/bin/bash
######################################################################
# .what = mask each clock time that the husky timestamp check would refuse,
#         in every staged document, and stage it again
#
# .why  = the check has no exemptions, and prose with examples has dozens.
#         an example is often about what came first, so each time in a file
#         is numbered by its order on the clock: [time 1], [time 2]
#
# usage:
#   rhx timestamps.staged.mask                 # plan: which files, how many lines
#   rhx timestamps.staged.mask --mode apply
#   rhx timestamps.staged.mask --help
#
# guarantee:
#   - reads the pattern from .husky/check.timestamps.sh, so it never drifts
#   - documents alone (md, html, tsv), and a route's stamp: code and snapshots are mended by hand
#   - keeps the date, and all else on the line; an iso duration is left as it is
#   - a file with edits that aren't staged is skipped, and named
#   - exit 0 = done, exit 2 = bad args, or a file was skipped
######################################################################
set -eu

MODE="plan"
while [ $# -gt 0 ]; do
  case "$1" in
    --mode) MODE="${2:-}"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    --help|-h)
      echo "rhx timestamps.staged.mask — mask each clock time in a staged document as [time N]"
      echo "   ├─ usage = rhx timestamps.staged.mask [--mode plan|apply]"
      echo "   └─ exit = 0 done, 2 bad args or a file skipped"
      exit 0
      ;;
    *) echo "✋ ConstraintError: unknown option $1" >&2; exit 2 ;;
  esac
done
case "$MODE" in plan|apply) ;; *) echo "✋ ConstraintError: --mode takes plan or apply" >&2; exit 2 ;; esac

# load the pattern from the hook itself, so the two never drift
HOOK=".husky/check.timestamps.sh"
[ -f "$HOOK" ] || { echo "✋ ConstraintError: $HOOK not found; run from the repo root" >&2; exit 2; }
eval "$(grep -E '^(CLOCK_COLON|CLOCK_DASH|ZONE|TIMESTAMP_PATTERN|DURATION_PATTERN)=' "$HOOK")"

# shellcheck disable=SC2016 # the dollars are perl's own
MASK='
  my $two = qr/[0-5]\d/;
  my $hour = qr/(?:[01]\d|2[0-3])/;
  my $clock = qr/(?:(?<![0-9:])(?<!PT)$hour:$two(?::$two)?(?:\.\d+)?|(?<=T)(?<!PT)$hour-$two(?:-$two)?)(?!\d)/;
  my %at = ();
  $at{$_} = 1 for /$clock/g;
  my $count = 0;
  $at{$_} = ++$count for sort keys %at;
  s/($clock)Z?/$count > 1 ? "[time $at{$1}]" : "[time]"/ge;
'

echo "🔧 timestamps.staged.mask --mode $MODE"
SKIPPED=0
while IFS= read -r file; do
  [ -n "$file" ] || continue
  lines=$(git show ":$file" | sed -E "s/$DURATION_PATTERN//g" | LC_ALL=C grep -cIE "$TIMESTAMP_PATTERN" || true)
  [ "$lines" -gt 0 ] || continue
  if ! git diff --quiet -- "$file"; then
    echo "   ├─ skipped, since it has edits that aren't staged = $file"
    SKIPPED=1
    continue
  fi
  echo "   ├─ $lines lines = $file"
  [ "$MODE" = "apply" ] || continue
  perl -0777 -i -pe "$MASK" "$file"
  git add -- "$file"
done <<EOF
$(git -c core.quotepath=off diff --cached --name-only --diff-filter=ACM -- '*.md' '*.md.min' '*.html' '*.tsv' '*.stamp')
EOF
if [ "$MODE" = "plan" ]; then echo "   └─ run with --mode apply to mask them"; else echo "   └─ masked, and staged again"; fi
[ "$SKIPPED" -eq 0 ] || exit 2
