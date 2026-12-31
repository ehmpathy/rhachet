#!/usr/bin/env bash
######################################################################
# .what = probe how a gate started by spawnSync tells rhx how a run ended
#
# .why  = a skill may itself exit 2, or 124, so an exit code can't say
#         whether the skill ended or the gate refused it. the gate says a
#         line on a descriptor of its own instead. this proves which form
#         of that both node and bun can read
#
# usage:
#   rhx mech.verdict.probe
#
# guarantee:
#   - writes only under .temp/, and removes what it made
#   - exit 0 = probe printed, 1 = malfunction
######################################################################
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(git rev-parse --show-toplevel)"
mkdir -p "$ROOT/.temp"

echo "🔭 mech.verdict.probe"
echo "   ├─ node $(node --version)"
node "$SKILL_DIR/mech.verdict.probe.js" "$ROOT/.temp"
echo "   └─ bun $("$ROOT/node_modules/.bin/bun" --version)"
"$ROOT/node_modules/.bin/bun" "$SKILL_DIR/mech.verdict.probe.js" "$ROOT/.temp"
