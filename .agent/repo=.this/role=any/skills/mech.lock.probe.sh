#!/usr/bin/env bash
######################################################################
# .what = probe a file lock that typescript can take and the kernel frees
#
# .why  = a cron's or a sock's entry runs one at a time, and a strike is
#         counted under a lock. `withRepoMutex` lapses after 5 minutes,
#         so a longer run would lose it, and a dead owner blocks its
#         peers until then. `flock(1)` from a child, whose stdin is a pipe
#         from us, should do neither. this proves it under node and bun
#
# usage:
#   rhx mech.lock.probe
#
# guarantee:
#   - writes only under .temp/, and removes what it made
#   - exit 0 = probe printed, 1 = malfunction
######################################################################
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(git rev-parse --show-toplevel)"
mkdir -p "$ROOT/.temp"

echo "🔭 mech.lock.probe"
echo "   ├─ $(flock --version), from $(dpkg -S "$(readlink -f "$(command -v flock)")" 2>/dev/null || echo 'no package')"
echo "   ├─ essential on this os = $(dpkg-query -W -f='${Essential}' util-linux 2>/dev/null || echo unknown)"
echo "   ├─ node"
node "$SKILL_DIR/mech.lock.probe.js" "$ROOT/.temp"
echo "   └─ bun"
"$ROOT/node_modules/.bin/bun" "$SKILL_DIR/mech.lock.probe.js" "$ROOT/.temp"
