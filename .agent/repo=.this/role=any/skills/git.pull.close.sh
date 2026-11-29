#!/usr/bin/env bash
######################################################################
# .what = close one open pull, unmerged, with a comment that says why
#
# .why  = `gh pr close` is not pre-approved, and a split of one branch
#         into a stack of prs supersedes a pull: the old one must close,
#         and its readers must learn where the work went. this paves the
#         one write, with the reason on record
#
# .note = interim; promoted into rhachet-roles-ehmpathy (mechanic role),
#         beside git.pull.title and git.pull.description, via ehmpathy/rhachet-roles-ehmpathy#1576
#
# usage:
#   rhx git.pull.close --which 889 --why 'superseded by #891'                # plan
#   rhx git.pull.close --which 889 --why 'superseded by #891' --mode apply   # write
#
# options:
#   --which   the pull number (required)
#   --why     why it closes, left as a comment on the pull (required)
#   --mode    plan (default, no write) | apply
#
# guarantee:
#   - closes only; never merges, never deletes the branch
#   - the comment opens with 🐢 and gives the why, posted before the close
#   - a pull already closed or merged is a no-op, exit 0
#   - refuses a why that has a secret-shaped value
#   - exit 0 = planned, closed, or already closed · 1 = malfunction · 2 = bad input
######################################################################
set -euo pipefail

WHICH=""
WHY=""
MODE="plan"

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
  echo "🐚 git.pull.close — close one open pull, unmerged, with the why on record"
  echo "   ├─ usage"
  echo "   │  └─ rhx git.pull.close --which <n> --why '<why>' [--mode plan|apply]"
  echo "   ├─ example: rhx git.pull.close --which 889 --why 'superseded by #891' --mode apply"
  echo "   └─ exit: 0 done, 1 malfunction, 2 bad input"
}

# parse args
while [[ $# -gt 0 ]]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --) shift ;;
    --which) WHICH="${2:-}"; shift 2 ;;
    --why) WHY="${2:-}"; shift 2 ;;
    --mode) MODE="${2:-}"; shift 2 ;;
    help|--help|-h) emit_help; exit 0 ;;
    *) refuse "unknown arg '$1'" "rhx git.pull.close --help" ;;
  esac
done

# validate the input
[[ -n "$WHICH" ]] || refuse "--which is required" "rhx git.pull.close --which 889 --why 'superseded by #891'"
[[ "$WHICH" =~ ^[0-9]+$ ]] || refuse "--which must be a pull number, got '$WHICH'" "--which 889"
[[ -n "${WHY//[[:space:]]/}" ]] || refuse "--why is required; a closed pull must say where its work went" "--why 'superseded by #891'"
[[ "$MODE" == "plan" || "$MODE" == "apply" ]] || refuse "--mode must be plan or apply, got '$MODE'" "--mode plan"
SECRET_PATTERN='(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|gho_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9_-]{20,}|xox[abpors]-[A-Za-z0-9-]{10,})'
if printf '%s' "$WHY" | grep -Eq "$SECRET_PATTERN"; then
  refuse "the why has a secret-shaped value" "remove it; a pull comment is public to every reader of the repo"
fi

# read the pull
ONE="$(gh pr view "$WHICH" --json number,title,state,url)" || refuse "no pull #$WHICH found" "check the number: gh pr view $WHICH"
STATUS="$(echo "$ONE" | jq -r .state)"

# emit the plan
echo "🐢 heres the wave..."
echo ""
echo "🐚 git.pull.close --which $WHICH --mode $MODE"
echo "   ├─ pull: #$WHICH ($(echo "$ONE" | jq -r .url))"
echo "   ├─ title: $(echo "$ONE" | jq -r .title)"
echo "   ├─ why: $WHY"
if [[ "$STATUS" != "OPEN" ]]; then
  echo "   └─ verdict: already $(echo "$STATUS" | tr '[:upper:]' '[:lower:]') — no-op"
  exit 0
fi
if [[ "$MODE" == "plan" ]]; then
  echo "   └─ verdict: would comment, then close (plan; rerun with --mode apply)"
  exit 0
fi

# the comment, then the close
gh pr comment "$WHICH" --body "🐢 closed: $WHY" > /dev/null || { echo "💥 MalfunctionError: gh failed to comment on pull #$WHICH" >&2; exit 1; }
gh pr close "$WHICH" > /dev/null || { echo "💥 MalfunctionError: gh failed to close pull #$WHICH" >&2; exit 1; }

# read back
AFTER="$(gh pr view "$WHICH" --json state --jq .state)" || { echo "💥 MalfunctionError: could not read back pull #$WHICH" >&2; exit 1; }
[[ "$AFTER" == "CLOSED" ]] || { echo "💥 MalfunctionError: pull #$WHICH reads back as $AFTER, not CLOSED" >&2; exit 1; }
echo "   └─ verdict: commented, closed, read back closed"