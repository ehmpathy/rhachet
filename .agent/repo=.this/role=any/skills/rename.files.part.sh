#!/usr/bin/env bash
######################################################################
# .what = rename every tracked file whose basename contains a part
#
# .why  = a symbol rename (HookDispatch → BrainHookDispatch) must move
#         each file named for the symbol too, since filename === opname;
#         mvsafe moves one path or one glob, never a part swap
#
# usage:
#   rename.files.part.sh --old HookDispatch --new BrainHookDispatch --path src            # plan
#   rename.files.part.sh --old HookDispatch --new BrainHookDispatch --path src --mode apply
#
# guarantee:
#   - only git-tracked files under --path, and only their basename, change
#   - an occurrence of --new already in a name is kept as is, so a rerun
#     and an already-qualified name (BrainHookDispatch) never double
#   - plan by default; --mode apply moves via `git mv`, so history follows
#   - exit 2 on bad input, on a path outside the repo, or on a collision
######################################################################
set -euo pipefail

OLD=""
NEW=""
SCOPE=""
MODE="plan"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --skill | --repo | --role) shift 2 ;;
    --old) OLD="${2:-}"; shift 2 ;;
    --new) NEW="${2:-}"; shift 2 ;;
    --path) SCOPE="${2:-}"; shift 2 ;;
    --mode) MODE="${2:-}"; shift 2 ;;
    -h | --help)
      sed -n '2,19p' "${BASH_SOURCE[0]}"
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown argument: $1" >&2
      echo "   └─ fix: see rhx rename.files.part --help" >&2
      exit 2
      ;;
  esac
done

# reject absent or bad input
if [[ -z "$OLD" || -z "$NEW" || -z "$SCOPE" ]]; then
  echo "✋ ConstraintError: --old, --new, and --path are each required" >&2
  echo "   └─ fix: rhx rename.files.part --old Foo --new BarFoo --path src" >&2
  exit 2
fi
if [[ "$MODE" != "plan" && "$MODE" != "apply" ]]; then
  echo "✋ ConstraintError: --mode must be plan or apply" >&2
  echo "   └─ got: $MODE" >&2
  exit 2
fi

# bound the scope to the repo
REPO_ROOT="$(git rev-parse --show-toplevel)"
SCOPE_ABS="$(cd "$REPO_ROOT" && realpath -m "$SCOPE")"
if [[ "$SCOPE_ABS" != "$REPO_ROOT" && "$SCOPE_ABS" != "$REPO_ROOT"/* ]]; then
  echo "✋ ConstraintError: --path must sit within the repo" >&2
  echo "   └─ got: $SCOPE" >&2
  exit 2
fi

# swap the part in one basename; an extant --new is set aside first, so it never doubles
SENTINEL=$'\x01'
as_name_renamed() {
  local name="$1"
  name="${name//"$NEW"/$SENTINEL}"
  name="${name//"$OLD"/$NEW}"
  printf '%s' "${name//$SENTINEL/$NEW}"
}

# collect each tracked file whose basename changes
cd "$REPO_ROOT"
MOVES=()
while IFS= read -r FILE; do
  [[ -n "$FILE" ]] || continue
  BASE="$(basename "$FILE")"
  BASE_NEXT="$(as_name_renamed "$BASE")"
  [[ "$BASE" != "$BASE_NEXT" ]] || continue
  MOVES+=("$FILE"$'\t'"$(dirname "$FILE")/$BASE_NEXT")
done < <(git ls-files -- "$SCOPE_ABS")

# refuse a move onto a path already present
for MOVE in "${MOVES[@]+"${MOVES[@]}"}"; do
  DEST="${MOVE#*$'\t'}"
  if [[ -e "$DEST" ]]; then
    echo "✋ ConstraintError: a rename would land on a path already present" >&2
    echo "   ├─ from: ${MOVE%%$'\t'*}" >&2
    echo "   └─ onto: $DEST" >&2
    exit 2
  fi
done

# report, and move on apply
echo "🐢 $([[ "$MODE" == "apply" ]] && echo "sweet" || echo "heres the wave...")"
echo ""
echo "🐚 rename.files.part --mode $MODE"
echo "   ├─ old = $OLD"
echo "   ├─ new = $NEW"
echo "   ├─ path = $SCOPE"
echo "   └─ ${#MOVES[@]} files"
for MOVE in "${MOVES[@]+"${MOVES[@]}"}"; do
  FROM="${MOVE%%$'\t'*}"
  DEST="${MOVE#*$'\t'}"
  echo "      ├─ $FROM"
  echo "      │  └─ $DEST"
  if [[ "$MODE" == "apply" ]]; then git mv -- "$FROM" "$DEST"; fi
done
if [[ "$MODE" == "plan" ]]; then
  echo ""
  echo "🥥 plan writes naught; rerun with --mode apply to move"
fi
