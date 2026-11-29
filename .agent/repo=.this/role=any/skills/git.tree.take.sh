#!/usr/bin/env bash
######################################################################
# .what = take named paths, whole, from a git ref into this tree
#
# .why  = a split of one branch into a stack of prs builds each layer
#         from the files of the source branch: a whole file the layer
#         owns is taken as the source has it, and, with --prune, a path
#         the source lacks is removed. one paved call per batch, in
#         place of a hand copy per file
#
# usage:
#   rhx git.tree.take --from <ref> --path <path> [--path <path>]...
#   rhx git.tree.take --from <ref> --paths-from <file>   # one path per line
#   rhx git.tree.take --from <ref> --paths-from <file> --prune
#   rhx git.tree.take --from <ref> --paths-from <file> --into tree    # tree only, index untouched
#   rhx git.tree.take --from HEAD --paths-from <file> --into index    # unstage, tree untouched
#
# guarantee:
#   - writes the work tree and the index only; never commits, never moves HEAD
#   - --into names which it writes: tree, index, or both (default both)
#   - a path the ref has is written as the ref has it (`git restore --source`)
#   - a path the ref lacks is refused, named, before any write; with
#     --prune it is removed from the index and the tree instead
#   - exit 0 = taken · exit 2 = bad input or a path the ref lacks
######################################################################
set -euo pipefail

from=''
prune=0
into='both'
paths=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --from) from="${2:-}"; shift 2 ;;
    --into) into="${2:-}"; shift 2 ;;
    --path) paths+=("${2:-}"); shift 2 ;;
    --prune) prune=1; shift ;;
    --paths-from)
      while IFS= read -r line || [[ -n "$line" ]]; do
        [[ -n "$line" && "$line" != \#* ]] && paths+=("$line")
      done < "${2:-/dev/null}"
      shift 2
      ;;
    # rhx passes its own selectors through
    --skill | --repo | --role) shift 2 ;;
    --help | -h)
      echo "usage: rhx git.tree.take --from <ref> --path <path>... | --paths-from <file> [--prune]"
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown arg $1" >&2
      echo "   └─ usage: rhx git.tree.take --from <ref> --path <path>... [--prune]" >&2
      exit 2
      ;;
  esac
done

# a ref and at least one path
if [[ -z "$from" || ${#paths[@]} -eq 0 ]]; then
  echo "✋ ConstraintError: --from and at least one --path are required" >&2
  echo "   └─ usage: rhx git.tree.take --from <ref> --path <path>... [--prune]" >&2
  exit 2
fi
case "$into" in
  tree) restore_flags=(--worktree) ;;
  index) restore_flags=(--staged) ;;
  both) restore_flags=(--staged --worktree) ;;
  *)
    echo "✋ ConstraintError: --into must be tree, index, or both; got '${into}'" >&2
    exit 2
    ;;
esac
if ! git cat-file -e "${from}^{commit}" 2> /dev/null; then
  echo "✋ ConstraintError: no commit named ${from}" >&2
  exit 2
fi

# split the paths by presence in the ref, before any write
present=()
absent=()
for one in "${paths[@]}"; do
  if git cat-file -e "${from}:${one}" 2> /dev/null; then
    present+=("$one")
  else
    absent+=("$one")
  fi
done
if [[ ${#absent[@]} -gt 0 && "$prune" != 1 ]]; then
  echo "✋ ConstraintError: ${#absent[@]} path(s) not in ${from}" >&2
  for one in "${absent[@]}"; do echo "   ├─ ${one}" >&2; done
  echo "   └─ fix = drop them from the list, or pass --prune to remove them" >&2
  exit 2
fi

# the take, then the prune
[[ ${#present[@]} -gt 0 ]] && git restore --source "$from" "${restore_flags[@]}" -- "${present[@]}"
if [[ ${#absent[@]} -gt 0 ]]; then
  [[ "$into" != tree ]] && git rm -q -r -f --cached --ignore-unmatch -- "${absent[@]}"
  if [[ "$into" != index ]]; then
    for one in "${absent[@]}"; do rm -rf -- "$one"; done
  fi
fi
echo "🐢 taken"
echo ""
echo "🐚 git.tree.take --from ${from} --into ${into}"
echo "   ├─ ${#present[@]} path(s) taken"
echo "   └─ ${#absent[@]} path(s) pruned"