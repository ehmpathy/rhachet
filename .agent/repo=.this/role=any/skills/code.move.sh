#!/usr/bin/env bash
######################################################################
# .what = move operations from one dir of src/ into another, each with its tests,
#         and repair every import and path that names them
#
# .why  = one operation per file means a dir is put right by a move of files. by
#         hand that is two renames and two replaces a name, and one import
#         forgotten each time
#
# usage:
#   rhx code.move --from src/domain.operations/mech/invocation \
#     --into src/domain.operations/mech/tree --names genMechTreeDir,isMechTreeGone
#   ... --mode apply
#
# options:
#   --from   the dir of src/ they are in
#   --into   the dir of src/ they go to; made where it isn't there
#   --names  each file's name without `.ts`, with a comma between
#   --mode   plan (default) | apply
#
# guarantee:
#   - moves <name>.ts, its tests, and their snapshots; never onto a file
#   - repairs `@src/` and `./` imports, and each path to them in src/, blackbox/,
#     and .agent/repo=.this/. any other file that names one is for you to see to
#   - plan by default; exit 2 on bad args or an absent file
#
# .note = run `npx rhx fix.format.quiet` after: the order of imports is left to it
######################################################################
set -euo pipefail

fail() {
  echo "✋ ConstraintError: $1" >&2
  exit 2
}

FROM=""; INTO=""; NAMES=""; MODE="plan"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --from) FROM="${2%/}"; shift 2 ;;
    --into) INTO="${2%/}"; shift 2 ;;
    --names) NAMES="$2"; shift 2 ;;
    --mode) MODE="$2"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -e '1,2d' -e '/^###/Q' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) fail "unknown option: $1" ;;
  esac
done
cd "$(git rev-parse --show-toplevel)"
[[ "$FROM" == src/* && -d "$FROM" ]] || fail "--from must be a dir of src/"
[[ "$INTO" == src/* && "$INTO" != *..* && "$INTO" != "$FROM" ]] || fail "--into must be another dir of src/"
[[ "$MODE" == plan || "$MODE" == apply ]] || fail "--mode must be plan or apply"
[[ "$NAMES" =~ ^[A-Za-z0-9_.]+(,[A-Za-z0-9_.]+)*$ ]] || fail "--names must be names with a comma between"
IFS=',' read -ra ALL <<< "$NAMES"

# each file that moves, tests and snapshots with it
MOVED=()
for name in "${ALL[@]}"; do
  [[ -f "$FROM/$name.ts" ]] || fail "$FROM/$name.ts is not there"
  for suffix in .ts .test.ts .integration.test.ts; do
    [[ -f "$FROM/$name$suffix" ]] && MOVED+=("$name$suffix")
    [[ -f "$FROM/__snapshots__/$name$suffix.snap" ]] && MOVED+=("__snapshots__/$name$suffix.snap")
  done
done
for file in "${MOVED[@]}"; do [[ ! -e "$INTO/$file" ]] || fail "$INTO/$file is there already"; done

# who names one by its path: the dir less `src/`, so an alias and a plain path are both found
ANY="$(IFS='|'; echo "${ALL[*]}")"
ANY="${ANY//./\\.}"
mapfile -t CITED < <(grep -rlP "\Q${FROM#src/}\E/(__snapshots__/)?($ANY)\b" src blackbox .agent/repo=.this || true)
mapfile -t PEERS < <(grep -lP "'\./($ANY)'" "$FROM"/*.ts || true)

echo "🔧 code.move --mode $MODE"
echo "   ├─ from = $FROM"
echo "   ├─ into = $INTO"
echo "   ├─ ${#MOVED[@]} files move"
echo "   ├─ ${#CITED[@]} files name one by its path"
if [[ "$MODE" == plan ]]; then
  echo "   └─ run it with --mode apply"
  exit 0
fi

export FROM_REL="${FROM#src/}" INTO_REL="${INTO#src/}" ANY
[[ ${#CITED[@]} -eq 0 ]] || perl -pi -e 's{\Q$ENV{FROM_REL}\E/(__snapshots__/)?($ENV{ANY})\b}{$ENV{INTO_REL}/@{[$1 // ""]}$2}g' "${CITED[@]}"

# a peer that stays names it by its path from now on; one that goes along keeps its `./`, and names who stays by path
for peer in "${PEERS[@]}"; do
  [[ " ${MOVED[*]} " == *" ${peer##*/} "* ]] || perl -pi -e "s{'\./($ANY)'}{'\@src/\$ENV{INTO_REL}/\$1'}g" "$peer"
done
mkdir -p "$INTO"
for file in "${MOVED[@]}"; do
  [[ "$file" == __snapshots__/* ]] || perl -pi -e "s{'\./(?!(?:$ANY)')([^']+)'}{'\@src/\$ENV{FROM_REL}/\$1'}g" "$FROM/$file"
  mkdir -p "$(dirname "$INTO/$file")"
  mv -n "$FROM/$file" "$INTO/$file"
done
echo "   └─ done; then npx rhx fix.format.quiet, and the types"
