#!/usr/bin/env bash
######################################################################
# .what = rerun the failed checks of one named pull, at its current head
#
# .why  = `gh run rerun` is not pre-approved, and `git.release --retry`
#         acts only on this tree's own branch. a check can go red on a
#         pull this tree is not on: a stale title check, or a flake on one
#         layer of a stack. this paves the one rerun, at the pull's head
#
# .note = interim; promoted into rhachet-roles-ehmpathy (mechanic role),
#         beside git.pull.title and git.release, via ehmpathy/rhachet-roles-ehmpathy#1578
#
# usage:
#   rhx git.pull.recheck --which 885                # plan
#   rhx git.pull.recheck --which 885 --mode apply   # rerun the failed jobs
#
# options:
#   --which   the pull number (required)
#   --mode    plan (default, no write) | apply
#
# guarantee:
#   - reruns only the failed jobs of runs at the pull's current head sha;
#     a run of an older head is never rerun
#   - never pushes, never merges, never edits the pull
#   - a pull with no failed run is a no-op, exit 0
#   - exit 0 = planned, rerun, or naught failed · 1 = malfunction · 2 = bad input
######################################################################
set -euo pipefail

WHICH=""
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
  echo "🐚 git.pull.recheck — rerun the failed checks of one pull, at its head"
  echo "   ├─ usage"
  echo "   │  └─ rhx git.pull.recheck --which <n> [--mode plan|apply]"
  echo "   ├─ example: rhx git.pull.recheck --which 885 --mode apply"
  echo "   └─ exit: 0 done, 1 malfunction, 2 bad input"
}

# parse args
while [[ $# -gt 0 ]]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --) shift ;;
    --which) WHICH="${2:-}"; shift 2 ;;
    --mode) MODE="${2:-}"; shift 2 ;;
    help|--help|-h) emit_help; exit 0 ;;
    *) refuse "unknown arg '$1'" "rhx git.pull.recheck --help" ;;
  esac
done

# validate the input
[[ -n "$WHICH" ]] || refuse "--which is required" "rhx git.pull.recheck --which 885"
[[ "$WHICH" =~ ^[0-9]+$ ]] || refuse "--which must be a pull number, got '$WHICH'" "--which 885"
[[ "$MODE" == "plan" || "$MODE" == "apply" ]] || refuse "--mode must be plan or apply, got '$MODE'" "--mode plan"

# read the pull's head, and the failed runs at it
ONE="$(gh pr view "$WHICH" --json number,url,headRefName,headRefOid)" || refuse "no pull #$WHICH found" "check the number: gh pr view $WHICH"
BRANCH="$(echo "$ONE" | jq -r .headRefName)"
SHA="$(echo "$ONE" | jq -r .headRefOid)"
RUNS="$(gh run list --branch "$BRANCH" --limit 50 --json databaseId,headSha,conclusion,workflowName \
  --jq "[.[] | select(.headSha == \"$SHA\" and .conclusion == \"failure\")]")" \
  || { echo "💥 MalfunctionError: gh could not list the runs of $BRANCH" >&2; exit 1; }
COUNT="$(echo "$RUNS" | jq length)"

# emit the plan
echo "🐢 heres the wave..."
echo ""
echo "🐚 git.pull.recheck --which $WHICH --mode $MODE"
echo "   ├─ pull: #$WHICH ($(echo "$ONE" | jq -r .url))"
echo "   ├─ head: $BRANCH @ ${SHA:0:7}"
if [[ "$COUNT" -eq 0 ]]; then
  echo "   └─ verdict: no failed run at this head — no-op"
  exit 0
fi
echo "   ├─ failed runs ($COUNT)"
for i in $(seq 0 $((COUNT - 1))); do
  GLYPH="├─"
  [[ $i -eq $((COUNT - 1)) ]] && GLYPH="└─"
  echo "   │  $GLYPH $(echo "$RUNS" | jq -r ".[$i].workflowName") ($(echo "$RUNS" | jq -r ".[$i].databaseId"))"
done
echo "   │"
if [[ "$MODE" == "plan" ]]; then
  echo "   └─ verdict: would rerun the failed jobs of $COUNT run(s) (plan; rerun with --mode apply)"
  exit 0
fi

# the rerun of each failed run's failed jobs
for ID in $(echo "$RUNS" | jq -r '.[].databaseId'); do
  gh run rerun "$ID" --failed > /dev/null || { echo "💥 MalfunctionError: gh failed to rerun run $ID" >&2; exit 1; }
done
echo "   └─ verdict: rerun the failed jobs of $COUNT run(s)"