#!/usr/bin/env bash
######################################################################
# .what = put node_modules and dist/ in step with the lockfile and src/
#
# .why  = after a move onto main, the lockfile may name packages that
#         node_modules lacks, and a build cut short leaves no dist/. in
#         this repo that breaks every hook: each role package loads
#         rhachet through `link:.`, so through this tree's dist/
#
# usage:
#   rhx deps.sync                  # plan: what is stale, and what apply would run
#   rhx deps.sync --mode apply     # install from the lockfile, then build where stale
#
# guarantee:
#   - installs by `pnpm install --frozen-lockfile` alone: it never edits the lockfile
#   - builds by `npm run build:ifstale`: no clean step, so a build cut short
#     never leaves less than it found
#   - each step is skipped where it is fresh, so a rerun converges
#   - exit 0 = in step; 1 = an install or a build failed; 2 = bad input or no pnpm
######################################################################

set -euo pipefail

MODE="plan"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --repo|--role|--skill)
      shift 2
      ;;
    --mode)
      MODE="${2:-}"
      shift 2
      ;;
    --help|-h)
      sed -n '2,20p' "$0"
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown arg: $1" >&2
      echo "   └─ usage: rhx deps.sync [--mode plan|apply]" >&2
      exit 2
      ;;
  esac
done
if [[ "$MODE" != "plan" && "$MODE" != "apply" ]]; then
  echo "✋ ConstraintError: --mode must be plan or apply, not '$MODE'" >&2
  exit 2
fi

GITROOT="$(git rev-parse --show-toplevel)"
LOCKFILE="$GITROOT/pnpm-lock.yaml"
MODULES_STAMP="$GITROOT/node_modules/.modules.yaml"
BUILD_STAMP="$GITROOT/dist/.build.stamp"

# is the install stale? the lockfile is newer than pnpm's own stamp, or there is none
INSTALL="fresh"
if [[ ! -f "$MODULES_STAMP" || "$LOCKFILE" -nt "$MODULES_STAMP" ]]; then
  INSTALL="stale"
fi

# is the build stale? no stamp; build:ifstale decides the rest by mtime
BUILD="checked by build:ifstale"
[[ -f "$BUILD_STAMP" ]] || BUILD="absent"

echo "🐢 heres the wave..."
echo ""
echo "🐚 deps.sync --mode $MODE"
echo "   ├─ install = $INSTALL"
echo "   └─ build = $BUILD"

if [[ "$MODE" == "plan" ]]; then
  echo ""
  echo "🥥 did you know?"
  echo "   └─ rhx deps.sync --mode apply"
  exit 0
fi

# install, only where stale
if [[ "$INSTALL" == "stale" ]]; then
  if ! command -v pnpm > /dev/null; then
    echo "✋ ConstraintError: pnpm is absent" >&2
    echo "   └─ fix: corepack enable pnpm" >&2
    exit 2
  fi
  echo ""
  echo "📦 pnpm install --frozen-lockfile"
  (cd "$GITROOT" && pnpm install --frozen-lockfile) || {
    echo "💥 MalfunctionError: the install failed; its output is above" >&2
    exit 1
  }
fi

# build, only where stale
echo ""
echo "🔨 npm run build:ifstale"
(cd "$GITROOT" && npm run build:ifstale) || {
  echo "💥 MalfunctionError: the build failed; its output is above" >&2
  exit 1
}

echo ""
echo "✨ deps.sync"
echo "   └─ node_modules and dist/ are in step"
