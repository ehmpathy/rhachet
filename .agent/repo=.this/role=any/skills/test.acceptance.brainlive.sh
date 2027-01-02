#!/usr/bin/env bash
######################################################################
# .what = run gated live-brain suites, scoped, on demand: acceptance, or integration
#
# .why  = a live-brain suite is skipped unless BRAIN_LIVE_SCOPE=all
#         (describeBrainLiveOnDemand), and an env-prefixed command is
#         no paved call. this is the one paved way to run such a suite,
#         so a driver who must prove a real-brain claim never improvises
#
# usage:
#   rhx test.acceptance.brainlive --scope 'path://roles.mods.realbrain'
#   rhx test.acceptance.brainlive --scope 'path://brain-dir-boot' --resnap
#   rhx test.acceptance.brainlive --what integration --scope 'path://actorAsk'
#
# options:
#   --scope    the git.repo.test scope for the suites to run (required). more than one stacks: a path and a name
#   --what     acceptance | integration (default: acceptance)
#   --resnap   write snapshots (default: verify only). refused beside a name:// scope, since jest then cuts each
#              snapshot that the name leaves out (rule.forbid.name-scoped-resnap)
#
# guarantee:
#   - exports BRAIN_LIVE_SCOPE=all, then delegates to
#     `rhx git.repo.test --what <what> --env test`
#     (which unlocks the keyrack, logs, and summarizes)
#   - a scope is required: a live-brain run spends real money, so it is
#     never a whole-tier sweep (rule.forbid.local-full-test-sweeps)
#   - the exit code of git.repo.test is passed through
######################################################################
set -euo pipefail

SCOPES=()
WHAT="acceptance"
RESNAP=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --scope) SCOPES+=(--scope "$2"); shift 2 ;;
    --what) WHAT="$2"; shift 2 ;;
    --resnap) RESNAP=(--resnap); shift ;;
    --help|-h) awk 'NR > 2 && /^#/ { sub(/^# ?/, ""); print } /^set -euo/ { exit }' "$0" | grep -v '^#*$' || :; exit 0 ;;
    --skill|--repo|--role) shift 2 ;;
    *) echo "✋ ConstraintError: unknown option: $1" >&2; exit 2 ;;
  esac
done
[[ ${#SCOPES[@]} -gt 0 ]] || { echo "✋ ConstraintError: --scope is required" >&2; exit 2; }
if [[ ${#RESNAP[@]} -gt 0 && "${SCOPES[*]}" == *name://* ]]; then
  echo "✋ ConstraintError: --resnap takes no name:// scope, since it would cut each snapshot that the name leaves out" >&2
  echo "   └─ scope by file: --scope 'path://<suite>' --resnap" >&2
  exit 2
fi

case "$WHAT" in
  acceptance) AGAINST=(--against local) ;;
  integration) AGAINST=() ;;
  *) echo "✋ ConstraintError: --what is acceptance or integration, not: $WHAT" >&2; exit 2 ;;
esac

export BRAIN_LIVE_SCOPE=all
exec rhx git.repo.test --what "$WHAT" "${AGAINST[@]}" --env test "${SCOPES[@]}" --mode apply "${RESNAP[@]}"
