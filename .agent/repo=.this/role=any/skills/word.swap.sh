#!/usr/bin/env bash
######################################################################
# .what = swap a word for another in every file under some paths, as a
#         whole word or as a whole part of a camelCase name
#
# .why  = sedreplace swaps literal text, so a short word would hit the
#         middle of others: `cap` in `capture`
#
# usage:
#   rhx word.swap --words 'cap=limit,caps=limits' --path src/a --path src/b
#   rhx word.swap --words 'Cap=Limit' --path src/a --mode apply
#   rhx word.swap --words 'cap=limit' --path src --skip '/keyrack/'
#
# guarantee:
#   - plan by default: prints each line as it would read
#   - writes only inside the repo; gitignored files and symlinks skipped
#   - each pair is letters only; `cap` never matches `Cap`
#   - exit 2 on bad input
######################################################################
set -euo pipefail

WORDS=""
MODE="plan"
SKIP=""
TARGETS=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --words) WORDS="${2:-}"; shift 2 ;;
    --path) TARGETS+=("${2:-}"); shift 2 ;;
    --skip) SKIP="${2:-}"; shift 2 ;;
    --mode) MODE="${2:-}"; shift 2 ;;
    --repo | --role | --skill) shift; [[ "${1:-}" != --* && -n "${1:-}" ]] && shift ;;
    --help | -h)
      sed -e '1,2d' -e '/^###/Q' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown argument: $1" >&2
      echo "   hint: rhx word.swap --help" >&2
      exit 2
      ;;
  esac
done

# guard the inputs
[[ -n "$WORDS" && "${#TARGETS[@]}" -gt 0 ]] || { echo "✋ ConstraintError: --words and --path are required" >&2; exit 2; }
[[ "$MODE" == "plan" || "$MODE" == "apply" ]] || { echo "✋ ConstraintError: --mode takes plan or apply" >&2; exit 2; }
[[ "$WORDS" =~ ^[A-Za-z]+=[A-Za-z]+(,[A-Za-z]+=[A-Za-z]+)*$ ]] || { echo "✋ ConstraintError: --words takes old=new pairs, letters only: '$WORDS'" >&2; exit 2; }
REPO_ROOT="$(git rev-parse --show-toplevel)"
PATHS=()
for target in "${TARGETS[@]}"; do
  abs="$(realpath -m "$target")"
  [[ "$abs" == "$REPO_ROOT" || "$abs" == "$REPO_ROOT"/* ]] || { echo "✋ ConstraintError: --path leaves the repo: '$target'" >&2; exit 2; }
  [[ -e "$abs" ]] || { echo "✋ ConstraintError: no such path: '$target'" >&2; exit 2; }
  PATHS+=("$abs")
done

# a word starts where no letter of its own word comes before, and ends where no small letter comes after
# shellcheck disable=SC2016 # the dollars are perl's own
SWAP='
  BEGIN {
    for my $pair (split /,/, $ENV{WORDS}) { my ($old, $new) = split /=/, $pair; $new{$old} = $new; }
    $any = join "|", sort { length $b <=> length $a } keys %new;
  }
  $hits += s/(?:(?<![A-Za-z])|(?<=[a-z])(?=[A-Z]))($any)(?![a-z])/$new{$1}/g;
'

# walk tracked + untracked files, gitignored excluded
TOTAL=0
while IFS= read -r file; do
  path="$REPO_ROOT/$file"
  [[ -f "$path" && ! -L "$path" ]] || continue
  lines=$(WORDS="$WORDS" perl -ne "$SWAP"' if ($hits) { print "$.: $_"; $hits = 0; }' "$path")
  [[ -n "$lines" ]] || continue
  TOTAL=$((TOTAL + 1))
  echo "$file"
  [[ "$MODE" == "apply" ]] || printf '%s\n' "$lines"
  [[ "$MODE" == "plan" ]] || WORDS="$WORDS" perl -i -pe "$SWAP" "$path"
done < <(git -C "$REPO_ROOT" ls-files --cached --others --exclude-standard -- "${PATHS[@]}" \
  | { if [[ -n "$SKIP" ]]; then grep -vE -- "$SKIP" || true; else cat; fi; })
echo "$TOTAL files, by --mode $MODE"
