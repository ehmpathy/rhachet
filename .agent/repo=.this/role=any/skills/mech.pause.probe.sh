#!/usr/bin/env bash
######################################################################
# .what = probe what ctrl-z and `fg` do to a watcher that has a wall to
#         keep, on a real terminal
#
# .why  = ctrl-z reaches rhx, the gate, and the skill at once. a gate that
#         stops with them has a clock that goes on, so a sound run is ended
#         as it comes back, and struck
#
# usage:
#   rhx mech.pause.probe             ~12 s
#
# guarantee:
#   - writes only under .temp/, ends each process it starts
#   - exit 0 = probe printed, 2 = host unfit
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

while [ $# -gt 0 ]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,17p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done
command -v gcc > /dev/null || { echo "✋ ConstraintError: gcc is absent; this probe builds a small c file" >&2; exit 2; }

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(git rev-parse --show-toplevel)"
BUN="$(readlink -f "$ROOT/node_modules/.bin/bun")"
WORK="$ROOT/.temp/pause.$$"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT
gcc -O2 -o "$WORK/probe" "$HERE/mech.pause.probe.c" -lutil || exit 2

cat > "$WORK/rhx.js" <<'EOF'
const { spawnSync } = require('node:child_process');
const [gate, form, skill] = process.argv.slice(2);
const ran = spawnSync(gate, ['gate', form, '3000', '--', 'bash', skill], { stdio: 'inherit' });
process.exit(ran.status ?? 1);
EOF
printf 'for n in 1 2 3 4; do sleep 0.5; done; echo "the skill ran to its end"\n' > "$WORK/skill.sh"

echo "🔭 mech.pause.probe"
echo "   ├─ a skill that takes 2 s, under a wall of 3 s; ctrl-z after 1 s, fg 3 s later"
echo "   ├─ a gate that stops too = $("$WORK/probe" pty -- "$BUN" "$WORK/rhx.js" "$WORK/probe" counts "$WORK/skill.sh")"
echo "   └─ a gate that stops its clock = $("$WORK/probe" pty -- "$BUN" "$WORK/rhx.js" "$WORK/probe" pauses "$WORK/skill.sh")"
exit 0
