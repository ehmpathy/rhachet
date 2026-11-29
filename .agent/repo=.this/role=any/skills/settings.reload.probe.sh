#!/usr/bin/env bash
######################################################################
# .what = run the settings shield's two moves on one brain dir, by hand:
#         a real copy of settings.of.repo.json renamed over the
#         settings.json arrow, a pause, then the arrow restored
#
# .why  = F11: does a live clone drop the hooks it got by --settings
#         when its settings.json changes under it? the shield in
#         `rhx init --hooks` makes exactly this change; this probe makes
#         it alone, so a clone's hook verdict before and after can be
#         compared with no other write in the span
#
# usage:
#   rhx settings.reload.probe --brain-dir .agent/.actors/actor.via.hash=<h>/brain/.claude
#   rhx settings.reload.probe --brain-dir <dir> --pause-s 5
#
# options:
#   --brain-dir  the actor brain dir whose settings.json to swap (required, inside the repo)
#   --pause-s    seconds the real copy stays in place (default 3)
#
# guarantee:
#   - leaves settings.json as the arrow to settings.of.grove.json, as the
#     layout findsert would
#   - refuses a brain dir whose settings.json is not that arrow (exit 2)
#   - exit 0 = swapped and restored, 1 = malfunction, 2 = bad input
######################################################################
set -euo pipefail

BRAIN_DIR=""
PAUSE_S=3

# parse named args
while [[ $# -gt 0 ]]; do
  case "$1" in
    --brain-dir) BRAIN_DIR="$2"; shift 2 ;;
    --pause-s) PAUSE_S="$2"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    --help|-h) awk 'NR > 2 && /^#/ { sub(/^# ?/, ""); print } /^set -euo/ { exit }' "${BASH_SOURCE[0]}" | grep -v '^#*$' || :; exit 0 ;;
    *) echo "✋ ConstraintError: unknown arg $1" >&2; exit 2 ;;
  esac
done

# reject an absent or foreign brain dir
if [[ -z "$BRAIN_DIR" ]]; then
  echo "✋ ConstraintError: --brain-dir is required" >&2
  exit 2
fi
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null)" || {
  echo "✋ ConstraintError: run from inside a git repo" >&2
  exit 2
}
BRAIN_DIR_ABS="$(cd "$BRAIN_DIR" 2>/dev/null && pwd)" || {
  echo "✋ ConstraintError: --brain-dir $BRAIN_DIR is not a dir" >&2
  exit 2
}
case "$BRAIN_DIR_ABS" in
  "$REPO_ROOT"/*) ;;
  *) echo "✋ ConstraintError: --brain-dir must sit inside the repo" >&2; exit 2 ;;
esac

# reject a settings.json that is not the grove arrow
ARROW="$BRAIN_DIR_ABS/settings.json"
if [[ "$(readlink "$ARROW" || true)" != "settings.of.grove.json" ]]; then
  echo "✋ ConstraintError: settings.json is not the arrow to settings.of.grove.json" >&2
  echo "   └─ fix: run the layout findsert (rhx init --hooks) first" >&2
  exit 2
fi

# the shield's first move: a real copy renamed over the arrow
cp "$BRAIN_DIR_ABS/settings.of.repo.json" "$ARROW.probe.tmp"
mv -f "$ARROW.probe.tmp" "$ARROW"
echo "🧮 settings.reload.probe"
echo "   ├─ swapped settings.json for a real copy at $(date -u +%H:%M:%S)"

# the span the writer runs in
sleep "$PAUSE_S"

# the shield's second move: drop the copy, restore the arrow
rm "$ARROW"
ln -s settings.of.grove.json "$ARROW"
echo "   └─ restored the arrow at $(date -u +%H:%M:%S)"
