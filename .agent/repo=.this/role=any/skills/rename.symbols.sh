#!/usr/bin/env bash
######################################################################
# .what = rename many symbols at once: each whole-word occurrence in
#         tracked files, and each tracked file whose basename names it
#
# .why  = a namespace sweep (Hook → BrainHook / RoleHook) moves dozens of
#         symbols; sedreplace swaps one part per call and cannot tell
#         isHookOfUnique from isHookOfUniqueKey, so a pairs file and a
#         whole-word match keep each rename exact
#
# usage:
#   rename.symbols.sh --pairs .log/pairs.txt --path src --path blackbox            # plan
#   rename.symbols.sh --pairs .log/pairs.txt --path src --path blackbox --mode apply
#
# pairs file:
#   one `old new` per line; blank lines and `#` lines are skipped
#
# guarantee:
#   - only git-tracked files under each --path change
#   - content: whole words only (letters, digits, `_` bound a word)
#   - files: a basename whose stem (the part before its first dot)
#     equals `old` moves via `git mv`
#   - plan by default; plan reports each pair's file and hit counts
#   - exit 2 on bad input, a path outside the repo, a dup or self pair,
#     or a move onto a path already present
######################################################################
set -euo pipefail

PAIRS=""
SCOPES=()
MODE="plan"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --skill | --repo | --role) shift 2 ;;
    --pairs) PAIRS="${2:-}"; shift 2 ;;
    --path) SCOPES+=("${2:-}"); shift 2 ;;
    --mode) MODE="${2:-}"; shift 2 ;;
    -h | --help)
      sed -n '2,26p' "${BASH_SOURCE[0]}"
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown argument: $1" >&2
      echo "   └─ fix: see rhx rename.symbols --help" >&2
      exit 2
      ;;
  esac
done

# reject absent or bad input
if [[ -z "$PAIRS" || ${#SCOPES[@]} -eq 0 ]]; then
  echo "✋ ConstraintError: --pairs and at least one --path are required" >&2
  echo "   └─ fix: rhx rename.symbols --pairs .log/pairs.txt --path src" >&2
  exit 2
fi
if [[ ! -f "$PAIRS" ]]; then
  echo "✋ ConstraintError: --pairs is not a file" >&2
  echo "   └─ got: $PAIRS" >&2
  exit 2
fi
if [[ "$MODE" != "plan" && "$MODE" != "apply" ]]; then
  echo "✋ ConstraintError: --mode must be plan or apply" >&2
  echo "   └─ got: $MODE" >&2
  exit 2
fi

# bound each scope to the repo
REPO_ROOT="$(git rev-parse --show-toplevel)"
PAIRS_ABS="$(realpath -m "$PAIRS")"
SCOPES_ABS=()
for SCOPE in "${SCOPES[@]}"; do
  SCOPE_ABS="$(cd "$REPO_ROOT" && realpath -m "$SCOPE")"
  if [[ "$SCOPE_ABS" != "$REPO_ROOT" && "$SCOPE_ABS" != "$REPO_ROOT"/* ]]; then
    echo "✋ ConstraintError: --path must sit within the repo" >&2
    echo "   └─ got: $SCOPE" >&2
    exit 2
  fi
  SCOPES_ABS+=("$SCOPE_ABS")
done
cd "$REPO_ROOT"

# read the pairs; refuse a malformed, self, or duplicate pair
OLDS=()
NEWS=()
while IFS= read -r LINE || [[ -n "$LINE" ]]; do
  [[ -z "${LINE// /}" || "$LINE" == \#* ]] && continue
  read -r OLD NEW REST <<<"$LINE"
  if [[ -z "${OLD:-}" || -z "${NEW:-}" || -n "${REST:-}" ]]; then
    echo "✋ ConstraintError: a pair must be exactly \`old new\`" >&2
    echo "   └─ got: $LINE" >&2
    exit 2
  fi
  if [[ ! "$OLD" =~ ^[A-Za-z_][A-Za-z0-9_]*$ || ! "$NEW" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]]; then
    echo "✋ ConstraintError: a pair must name two identifiers" >&2
    echo "   └─ got: $LINE" >&2
    exit 2
  fi
  if [[ "$OLD" == "$NEW" ]]; then
    echo "✋ ConstraintError: a pair renames a symbol onto itself" >&2
    echo "   └─ got: $LINE" >&2
    exit 2
  fi
  for SEEN in "${OLDS[@]+"${OLDS[@]}"}"; do
    if [[ "$SEEN" == "$OLD" ]]; then
      echo "✋ ConstraintError: a symbol is named twice in the pairs file" >&2
      echo "   └─ got: $OLD" >&2
      exit 2
    fi
  done
  OLDS+=("$OLD")
  NEWS+=("$NEW")
done <"$PAIRS_ABS"

# report header
echo "🐢 $([[ "$MODE" == "apply" ]] && echo "sweet" || echo "heres the wave...")"
echo ""
echo "🐚 rename.symbols --mode $MODE"
echo "   ├─ pairs = $PAIRS"
echo "   ├─ paths = ${SCOPES[*]}"
echo "   └─ ${#OLDS[@]} symbols"

# per pair: the files that name it in content, and the files named for it
for INDEX in "${!OLDS[@]}"; do
  OLD="${OLDS[$INDEX]}"
  NEW="${NEWS[$INDEX]}"
  FILES_HIT=()
  while IFS= read -r FILE; do
    [[ -n "$FILE" ]] && FILES_HIT+=("$FILE")
  done < <(git grep -l -w -e "$OLD" -- "${SCOPES_ABS[@]}" || true)
  HITS=0
  if [[ ${#FILES_HIT[@]} -gt 0 ]]; then
    HITS="$(git grep -o -w -e "$OLD" -- "${FILES_HIT[@]}" | wc -l | tr -d ' ')"
  fi
  MOVES=()
  while IFS= read -r FILE; do
    [[ -n "$FILE" ]] || continue
    BASE="$(basename "$FILE")"
    STEM="${BASE%%.*}"
    [[ "$STEM" == "$OLD" ]] || continue
    MOVES+=("$FILE"$'\t'"$(dirname "$FILE")/$NEW${BASE#"$STEM"}")
  done < <(git ls-files -- "${SCOPES_ABS[@]}")
  for MOVE in "${MOVES[@]+"${MOVES[@]}"}"; do
    DEST="${MOVE#*$'\t'}"
    if [[ -e "$DEST" ]]; then
      echo "✋ ConstraintError: a rename would land on a path already present" >&2
      echo "   ├─ from: ${MOVE%%$'\t'*}" >&2
      echo "   └─ onto: $DEST" >&2
      exit 2
    fi
  done
  echo "      ├─ $OLD → $NEW"
  echo "      │  └─ $HITS hits in ${#FILES_HIT[@]} files, ${#MOVES[@]} files moved"
  if [[ "$MODE" == "apply" ]]; then
    for FILE in "${FILES_HIT[@]+"${FILES_HIT[@]}"}"; do
      perl -pi -e "s/\\b\Q$OLD\E\\b/$NEW/g" -- "$FILE"
    done
    for MOVE in "${MOVES[@]+"${MOVES[@]}"}"; do
      git mv -- "${MOVE%%$'\t'*}" "${MOVE#*$'\t'}"
    done
  fi
done
if [[ "$MODE" == "plan" ]]; then
  echo ""
  echo "🥥 plan writes naught; rerun with --mode apply to rename"
fi
