#!/usr/bin/env bash
######################################################################
# .what = replay named commits onto an extant branch, and push it
#
# .why  = git.branch.cutover cuts only a fresh branch, and a switch is
#         not paved. a cure found on one layer of a stack must also land
#         on a pull whose branch already exists (an older layer, or the
#         mixed pull a split replaces). this replays the commits in a
#         scratch worktree, so this tree, its index and its HEAD never move
#
# .note = interim; promoted into rhachet-roles-ehmpathy (mechanic role),
#         beside git.branch.cutover, via ehmpathy/rhachet-roles-ehmpathy#1577
#
# usage:
#   rhx git.branch.pick --onto <branch> --pick <sha> [--pick <sha>]...                # plan
#   rhx git.branch.pick --onto <branch> --pick <sha> [--pick <sha>]... --mode apply   # replay + push
#
# options:
#   --onto    the extant branch, as origin has it (required)
#   --pick    a commit to replay, in order; repeat (at least one)
#   --mode    plan (default, no write) | apply
#
# guarantee:
#   - never touches this tree, its index, or its HEAD; the replay runs in a
#     scratch worktree, removed on every exit
#   - pushes fast-forward only, never --force; refuses main and master
#   - replays only seaturtle[bot] commits, and only while the commit grant
#     (.meter/git.commit.uses.jsonc) stands, as git.commit.push does
#   - a pick already on the branch is skipped, so a rerun is a no-op
#   - a conflict aborts the replay, names the commit, and pushes naught
#   - exit 0 = planned, pushed, or naught to push · 1 = malfunction · 2 = bad input or conflict
######################################################################
set -euo pipefail

ONTO=""
MODE="plan"
PICKS=()
BOT_EMAIL="seaturtle@ehmpath.com"

# refuse with a named fix
refuse() {
  echo "✋ ConstraintError: $1" >&2
  echo "   └─ fix: $2" >&2
  exit 2
}

# show help
emit_help() {
  echo "🐢 heres the wave..."
  echo ""
  echo "🐚 git.branch.pick — replay commits onto an extant branch, and push it"
  echo "   ├─ usage"
  echo "   │  └─ rhx git.branch.pick --onto <branch> --pick <sha>... [--mode plan|apply]"
  echo "   ├─ example: rhx git.branch.pick --onto turtle/reef-shoals --pick a1b2c3d --mode apply"
  echo "   └─ exit: 0 done, 1 malfunction, 2 bad input or conflict"
}

# parse args
while [[ $# -gt 0 ]]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --) shift ;;
    --onto) ONTO="${2:-}"; shift 2 ;;
    --pick) PICKS+=("${2:-}"); shift 2 ;;
    --mode) MODE="${2:-}"; shift 2 ;;
    help|--help|-h) emit_help; exit 0 ;;
    *) refuse "unknown arg '$1'" "rhx git.branch.pick --help" ;;
  esac
done

# validate the input
[[ -n "$ONTO" ]] || refuse "--onto is required" "rhx git.branch.pick --onto <branch> --pick <sha>"
[[ "$ONTO" != "main" && "$ONTO" != "master" ]] || refuse "refused onto $ONTO: a pick lands on a feature branch" "release to main via rhx git.release"
[[ ${#PICKS[@]} -gt 0 ]] || refuse "at least one --pick is required" "--pick <sha>"
[[ "$MODE" == "plan" || "$MODE" == "apply" ]] || refuse "--mode must be plan or apply, got '$MODE'" "--mode plan"
ROOT="$(git rev-parse --show-toplevel)"
[[ -f "$ROOT/.meter/git.commit.uses.jsonc" ]] || refuse "no commit grant in this tree" "a sponsor runs: rhx git.commit.uses set --quant N"

# read the branch and each pick
git fetch --quiet origin "$ONTO" || refuse "origin has no branch $ONTO" "name a branch origin has"
BASE="$(git rev-parse "origin/$ONTO")"
SHAS=()
for one in "${PICKS[@]}"; do
  SHA="$(git rev-parse --verify --quiet "${one}^{commit}")" || refuse "no commit named $one" "--pick <sha>"
  [[ "$(git log -1 --format=%ae "$SHA")" == "$BOT_EMAIL" ]] || refuse "commit ${SHA:0:8} is not authored by seaturtle[bot]" "pick only commits made via rhx git.commit.set"
  SHAS+=("$SHA")
done

# skip a pick whose patch the branch already has
TODO=()
for SHA in "${SHAS[@]}"; do
  if git cherry "$BASE" "$SHA" "${SHA}^" | grep -q "^- "; then
    continue
  fi
  TODO+=("$SHA")
done

# emit the plan
echo "🐢 heres the wave..."
echo ""
echo "🐚 git.branch.pick --onto $ONTO --mode $MODE"
echo "   ├─ base: origin/$ONTO @ ${BASE:0:7}"
echo "   ├─ picks (${#SHAS[@]}, in order)"
for i in "${!SHAS[@]}"; do
  SHA="${SHAS[$i]}"
  MARK="replay"
  [[ " ${TODO[*]:-} " == *" $SHA "* ]] || MARK="already on $ONTO, skipped"
  GLYPH="├─"
  [[ $i -eq $((${#SHAS[@]} - 1)) ]] && GLYPH="└─"
  echo "   │  $GLYPH ${SHA:0:7} $(git log -1 --format=%s "$SHA") ($MARK)"
done
echo "   │"
if [[ ${#TODO[@]} -eq 0 ]]; then
  echo "   └─ verdict: naught to replay — no-op"
  exit 0
fi
if [[ "$MODE" == "plan" ]]; then
  echo "   └─ verdict: would replay ${#TODO[@]} and push fast-forward (plan; rerun with --mode apply)"
  exit 0
fi

# the replay, in a scratch worktree that every exit removes
SCRATCH="$(mktemp -d)"
cleanup() { git worktree remove --force "$SCRATCH" > /dev/null 2>&1 || rm -rf "$SCRATCH"; }
trap cleanup EXIT
git worktree add --quiet --detach "$SCRATCH" "$BASE" || { echo "💥 MalfunctionError: could not add a scratch worktree at $BASE" >&2; exit 1; }
for SHA in "${TODO[@]}"; do
  if ! git -C "$SCRATCH" cherry-pick --allow-empty "$SHA" > /dev/null 2>&1; then
    FILES="$(git -C "$SCRATCH" diff --name-only --diff-filter=U | tr '\n' ' ')"
    git -C "$SCRATCH" cherry-pick --abort > /dev/null 2>&1 || true
    refuse "commit ${SHA:0:8} conflicts on $ONTO (${FILES:-unknown files}); naught was pushed" "cut a fresh branch instead: rhx git.branch.cutover begin --from $ONTO --into <new> --pick ${SHA:0:8}"
  fi
done
HEAD_NEW="$(git -C "$SCRATCH" rev-parse HEAD)"

# the push, fast-forward only
git -C "$SCRATCH" push --quiet origin "HEAD:refs/heads/$ONTO" || { echo "💥 MalfunctionError: push to origin/$ONTO failed (not a fast-forward, or no access)" >&2; exit 1; }
git fetch --quiet origin "$ONTO"
[[ "$(git rev-parse "origin/$ONTO")" == "$HEAD_NEW" ]] || { echo "💥 MalfunctionError: origin/$ONTO reads back at another commit than the replay" >&2; exit 1; }
echo "   └─ verdict: replayed ${#TODO[@]}, pushed, origin/$ONTO @ ${HEAD_NEW:0:7}"