#!/usr/bin/env bash
######################################################################
# .what = print each match of a regex with a few characters around it,
#         as `file:line: …before ⟦MATCH⟧ after…`, inside the repo; the file
#         is its base name alone
#
# .why  = a word sweep over dense prose needs each use in its phrase;
#         grepsafe prints the whole line, and one line here may be 5 kB
#
# usage:
#   rhx grep.words --pattern '\bruns?\b' --path <file|dir>
#   rhx grep.words --pattern '\bid\b' --path <dir> --skip '/archive/' --before 40 --after 30
#
# guarantee:
#   - reads only inside the repo; gitignored files skipped
#   - each match on a line of its own, more than one per line too
#   - exit 2 on bad input
######################################################################
set -euo pipefail

PATTERN=""
TARGET=""
SKIP=""
BEFORE=45
AFTER=35
while [[ $# -gt 0 ]]; do
  case "$1" in
    --pattern) PATTERN="${2:-}"; shift 2 ;;
    --path) TARGET="${2:-}"; shift 2 ;;
    --skip) SKIP="${2:-}"; shift 2 ;;
    --before) BEFORE="${2:-}"; shift 2 ;;
    --after) AFTER="${2:-}"; shift 2 ;;
    --repo | --role | --skill) shift; [[ "${1:-}" != --* && -n "${1:-}" ]] && shift ;;
    --help | -h)
      sed -e '1,2d' -e '/^###/Q' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown argument: $1" >&2
      echo "   hint: rhx grep.words --help" >&2
      exit 2
      ;;
  esac
done

# guard the inputs
[[ -n "$PATTERN" && -n "$TARGET" ]] || { echo "✋ ConstraintError: --pattern and --path are required" >&2; exit 2; }
[[ "$BEFORE" =~ ^[0-9]+$ && "$AFTER" =~ ^[0-9]+$ ]] || { echo "✋ ConstraintError: --before and --after take a number" >&2; exit 2; }
REPO_ROOT="$(git rev-parse --show-toplevel)"
abs="$(realpath -m "$TARGET")"
[[ "$abs" == "$REPO_ROOT" || "$abs" == "$REPO_ROOT"/* ]] || { echo "✋ ConstraintError: --path leaves the repo: '$TARGET'" >&2; exit 2; }
[[ -e "$abs" ]] || { echo "✋ ConstraintError: no such path: '$TARGET'" >&2; exit 2; }
PATTERN="$PATTERN" perl -e 'qr/$ENV{PATTERN}/' 2>/dev/null || { echo "✋ ConstraintError: --pattern is no valid regex: '$PATTERN'" >&2; exit 2; }

# print each match in its phrase; the file's base name alone, since a path is longer than the phrase
git -C "$REPO_ROOT" ls-files --cached --others --exclude-standard -- "$abs" \
  | { if [[ -n "$SKIP" ]]; then grep -vF -- "$SKIP" || true; else cat; fi; } \
  | sort -u \
  | while IFS= read -r file; do
      [[ -f "$REPO_ROOT/$file" && ! -L "$REPO_ROOT/$file" ]] || continue
      BEFORE="$BEFORE" AFTER="$AFTER" PATTERN="$PATTERN" NAME="$(basename "$file")" \
        perl -CSDA -Mutf8 -ne '
          while (/$ENV{PATTERN}/g) {
            my ($s, $e) = ($-[0], $+[0]);
            my $from = $s - $ENV{BEFORE};
            $from = 0 if $from < 0;
            print "$ENV{NAME}:$.: ", substr($_, $from, $s - $from), "⟦", substr($_, $s, $e - $s), "⟧", substr($_, $e, $ENV{AFTER}) =~ s/\n//r, "\n";
            last if $e == $s;
          }
        ' "$REPO_ROOT/$file"
    done
