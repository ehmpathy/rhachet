#!/usr/bin/env bash
######################################################################
# .what = install a published rhachet release into .temp, and print
#         the path of its bin
#
# .why  = a red-before clamp proves a defect on the release that shipped
#         it: the same acceptance scene runs against that release's bin
#         (RHACHET_BIN_UNDER_TEST), red there, green on this tree
#
# usage:
#   rhx rhachet.at.release --version 1.55.1
#   rhx rhachet.at.release --version 1.55.1 --output bin
#   rhx rhachet.at.release --version 1.55.1 --scope 'enroll.ambient-is-the-record'
#
# options:
#   --scope <regex>  run `rhx test.acceptance.credfree --scope <regex>` with the
#                    release's bin as RHACHET_BIN_UNDER_TEST
#
# guarantee:
#   - installs into .temp/rhachet.at.release/v$VERSION (gitignored), via pnpm
#   - idempotent: an installed release is reused
#   - --output bin prints only the bin path, for a caller to capture
#   - fails fast where pnpm is absent or the version is unknown, with the fix
######################################################################

set -euo pipefail

VERSION=""
OUTPUT="tree"
SCOPE=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --repo|--role|--skill) shift 2 ;;
    --version) VERSION="$2"; shift 2 ;;
    --scope) SCOPE="$2"; shift 2 ;;
    --output) OUTPUT="$2"; shift 2 ;;
    --help|-h)
      sed -n '2,19p' "$0"
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown flag $1" >&2
      echo "   └─ fix: rhx rhachet.at.release --version <x.y.z> [--output bin]" >&2
      exit 2
      ;;
  esac
done

# the version is required
if [[ -z "$VERSION" ]]; then
  echo "✋ ConstraintError: --version is required" >&2
  echo "   └─ fix: rhx rhachet.at.release --version 1.55.1" >&2
  exit 2
fi

# pnpm must be on the path
if ! command -v pnpm > /dev/null; then
  echo "✋ ConstraintError: pnpm is required" >&2
  echo "   └─ fix: corepack enable pnpm" >&2
  exit 2
fi

# install once per version
GITROOT="$(git rev-parse --show-toplevel)"
DIR="$GITROOT/.temp/rhachet.at.release/v$VERSION"
BIN="$DIR/node_modules/rhachet/bin/run"
if [[ ! -x "$BIN" ]]; then
  mkdir -p "$DIR"
  [[ -f "$DIR/package.json" ]] || echo '{ "name": "rhachet-at-release", "private": true }' > "$DIR/package.json"
  pnpm add "rhachet@$VERSION" --dir "$DIR" --ignore-workspace > "$DIR/install.log" 2>&1 || {
    echo "💥 MalfunctionError: pnpm could not install rhachet@$VERSION" >&2
    echo "   └─ log: $DIR/install.log" >&2
    exit 1
  }
fi

# run an acceptance scope against the release, where asked
if [[ -n "$SCOPE" ]]; then
  echo "🧮 rhachet.at.release"
  echo "   ├─ version = $VERSION"
  echo "   └─ scope = $SCOPE"
  echo ""
  RHACHET_BIN_UNDER_TEST="$BIN" exec npx rhx test.acceptance.credfree --scope "$SCOPE"
fi

# say where it is
if [[ "$OUTPUT" == "bin" ]]; then
  echo "$BIN"
  exit 0
fi
echo "🧮 rhachet.at.release"
echo "   ├─ version = $VERSION"
echo "   └─ bin = $BIN"
