#!/usr/bin/env bash
######################################################################
# .what = build, check, or test the gate's crate alone, and say which
#         toolchain this box has for it
#
# .why  = `npm run build` builds the whole of rhachet. a change to one
#         `.rs` file needs only its own compile, seconds in place of a
#         minute
#
# usage:
#   rhx mech.gate.build                    # build: bin/mech.gate, as `npm run build` makes it
#   rhx mech.gate.build --what check       # types and borrows alone, no binary
#   rhx mech.gate.build --what test        # the crate's own unit tests
#   rhx mech.gate.build --what format      # rustfmt over each file, in place
#   rhx mech.gate.build --what lock        # write Cargo.lock anew, from Cargo.toml
#   rhx mech.gate.build --what facts       # which toolchain, targets, and size
#
# guarantee:
#   - writes bin/mech.gate, Cargo.lock by `lock`, and the `.rs` files by
#     `format`; all else goes to node_modules/.cache/mech.gate
#   - a binary in use is swapped by a rename, never written over
#   - exit 0 = done; 1 = the compiler or a test said no; 2 = no cargo, or bad input
######################################################################
set -uo pipefail

WHAT="build"
while [ $# -gt 0 ]; do
  case "$1" in
    --what) WHAT="${2:-}"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -e '1,2d' -e '/^###/Q' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done

ROOT="$(git rev-parse --show-toplevel)"
CRATE="$ROOT/src/domain.operations/mech/invocation/gate/native"
command -v cargo > /dev/null || {
  echo "✋ ConstraintError: cargo is absent" >&2
  echo "   └─ solve = see https://rustup.rs" >&2
  exit 2
}
cd "$CRATE" || exit 2

case "$WHAT" in
  build) (cd "$ROOT" && npm run --silent build:compile:gate) || exit 1 ;;
  check) cargo check --locked --release || exit 1 ;;
  test) cargo test --locked -- --test-threads=8 || exit 1 ;;
  format) cargo fmt || exit 1 ;;
  lock) cargo generate-lockfile || exit 1 ;;
  facts) ;;
  *) echo "✋ ConstraintError: --what must be build, check, test, format, lock, or facts, not '$WHAT'" >&2; exit 2 ;;
esac

echo ""
echo "🔧 mech.gate.build --what $WHAT"
echo "   ├─ cargo = $(cargo --version)"
echo "   ├─ rustc = $(rustc --version)"
echo "   ├─ host = $(rustc -vV | grep '^host' | cut -d' ' -f2)"
if [ -f "$ROOT/bin/mech.gate" ]; then
  echo "   └─ bin/mech.gate = $(( $(stat -c %s "$ROOT/bin/mech.gate") / 1024 )) KiB, $(file -b "$ROOT/bin/mech.gate" | cut -d, -f1,4)"
else
  echo "   └─ bin/mech.gate = absent"
fi
