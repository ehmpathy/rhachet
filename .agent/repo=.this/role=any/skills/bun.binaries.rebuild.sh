#!/usr/bin/env bash
######################################################################
# .what = restore the bun binaries the hooks call: link bun, then
#         compile bin/run.bun.rhachet-run.bc and run.bun.rhachet-roles.bc
#
# .why  = bin/run.bun dispatches `roles boot` and `run --skill` to the
#         two .bc binaries; a hook that fires with them absent exits 127.
#         they are gitignored build output, so a fresh tree, a
#         `build:clean:bun`, or an install whose bun postinstall never
#         ran (node_modules/bun/bin/bun.exe left a placeholder) leaves
#         every stop hook broken. this puts both back in one call
#
# usage:
#   rhx bun.binaries.rebuild
#   rhx bun.binaries.rebuild --help
#
# guarantee:
#   - idempotent: a bun that already runs is not relinked
#   - relinks bun from its installed platform package (no download)
#   - compiles both .bc files via the repo's own build command
#   - exit 0 = both .bc files present and bun runs
#   - exit 1 = malfunction (bun relink or compile failed)
#   - exit 2 = constraint (bad arg, or bun not installed)
######################################################################

set -euo pipefail

# the dispatcher's own flags arrive in argv; any other token is refused by name
while [[ $# -gt 0 ]]; do
  case "$1" in
    --repo|--role|--skill)
      shift 2
      ;;
    --help|-h)
      sed -n '3,23p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown arg: $1" >&2
      echo "   └─ usage: rhx bun.binaries.rebuild" >&2
      exit 2
      ;;
  esac
done

GITROOT="$(git rev-parse --show-toplevel)"
cd "$GITROOT"
BUN_BIN="$GITROOT/node_modules/.bin/bun"

echo "🐢 lets ride..."
echo ""
echo "🐚 bun.binaries.rebuild"

# the version bun prints, or empty; the unlinked placeholder exits 0 and prints naught
get_bun_version() {
  "$BUN_BIN" --version 2>/dev/null || true
}

# link bun, unless it already runs
if [[ -n "$(get_bun_version)" ]]; then
  echo "   ├─ bun = $(get_bun_version), already linked"
else
  if [[ ! -d "$GITROOT/node_modules/bun" ]]; then
    echo "✋ ConstraintError: bun is not installed in node_modules" >&2
    echo "   └─ fix: pnpm install, then rerun rhx bun.binaries.rebuild" >&2
    exit 2
  fi
  pnpm rebuild bun >/dev/null
  if [[ -z "$(get_bun_version)" ]]; then
    echo "💥 MalfunctionError: bun still does not run after pnpm rebuild bun" >&2
    echo "   └─ fix: rm -rf node_modules && pnpm install, then rerun" >&2
    exit 1
  fi
  echo "   ├─ bun = $(get_bun_version), relinked"
fi

# compile both .bc files with the repo's own build command
npm run --silent build:compile:bun >/dev/null
for name in run.bun.rhachet-run.bc run.bun.rhachet-roles.bc; do
  if [[ ! -f "$GITROOT/bin/$name" ]]; then
    echo "💥 MalfunctionError: bin/$name absent after build:compile:bun" >&2
    exit 1
  fi
done
echo "   └─ compiled"
echo "      ├─ bin/run.bun.rhachet-run.bc"
echo "      └─ bin/run.bun.rhachet-roles.bc"
