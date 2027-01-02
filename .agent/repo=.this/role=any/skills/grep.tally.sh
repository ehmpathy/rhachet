#!/usr/bin/env bash
######################################################################
# .what = count regex matches per file under a path, inside the repo
#
# .why  = a sweep (a rename, a key regroup) starts from "which files,
#         how many hits each"; grepsafe lists lines, never a tally
#
# usage:
#   rhx grep.tally --pattern 'iron|cores' --path .agent/repo=.this
#   rhx grep.tally --pattern 'iron' --path . --skip '/archive/'
#
# guarantee:
#   - reads only inside the repo; gitignored files skipped
#   - prints "count path", highest first
#   - exit 2 on bad input
######################################################################
set -euo pipefail

PATTERN=""
TARGET=""
SKIP=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --pattern) PATTERN="${2:-}"; shift 2 ;;
    --path) TARGET="${2:-}"; shift 2 ;;
    --skip) SKIP="${2:-}"; shift 2 ;;
    --repo | --role | --skill) shift; [[ "${1:-}" != --* && -n "${1:-}" ]] && shift ;;
    --help | -h)
      sed -e '1,2d' -e '/^###/Q' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown argument: $1" >&2
      echo "   hint: rhx grep.tally --help" >&2
      exit 2
      ;;
  esac
done

# guard the inputs
[[ -n "$PATTERN" && -n "$TARGET" ]] || { echo "✋ ConstraintError: --pattern and --path are required" >&2; exit 2; }
REPO_ROOT="$(git rev-parse --show-toplevel)"
abs="$(realpath -m "$TARGET")"
[[ "$abs" == "$REPO_ROOT" || "$abs" == "$REPO_ROOT"/* ]] || { echo "✋ ConstraintError: --path leaves the repo: '$TARGET'" >&2; exit 2; }
[[ -e "$abs" ]] || { echo "✋ ConstraintError: no such path: '$TARGET'" >&2; exit 2; }
grep -qE -- "$PATTERN" /dev/null 2>/dev/null || [[ $? -eq 1 ]] || { echo "✋ ConstraintError: --pattern is no valid regex: '$PATTERN'" >&2; exit 2; }

# tally each file: tracked + untracked, gitignored excluded
git -C "$REPO_ROOT" ls-files --cached --others --exclude-standard -- "$abs" \
  | { if [[ -n "$SKIP" ]]; then grep -vF -- "$SKIP" || true; else cat; fi; } \
  | while IFS= read -r file; do
      [[ -f "$REPO_ROOT/$file" && ! -L "$REPO_ROOT/$file" ]] || continue
      count=$(grep -cE -- "$PATTERN" "$REPO_ROOT/$file" || true)
      if [[ "$count" -gt 0 ]]; then echo "$count $file"; fi
    done \
  | sort -rn
