#!/usr/bin/env bash
######################################################################
# .what = probe what ctrl-c does to rhx, to a gate, and to the skill
#         under it, on a real terminal
#
# .why  = ctrl-c reaches each process in the terminal's group at once: rhx,
#         the gate, and the skill. but bash starts a `&` child with that
#         signal ignored. so a gate that dies leaves it alive, and one that
#         lives may read it as a process left behind, and strike for it
#
# usage:
#   rhx mech.signal.probe
#
# guarantee:
#   - writes only under .temp/, ends each process it starts
#   - exit 0 = probe printed, 2 = host unfit
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

while [ $# -gt 0 ]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,18p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done
command -v gcc > /dev/null || { echo "✋ ConstraintError: gcc is absent; this probe builds a small c file" >&2; exit 2; }

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(git rev-parse --show-toplevel)"
BUN="$(readlink -f "$ROOT/node_modules/.bin/bun")"
WORK="$ROOT/.temp/signal.$$"
MARK="61$$"
mkdir -p "$WORK"
trap 'pkill -9 -f "^sleep $MARK" > /dev/null 2>&1; rm -rf "$WORK"' EXIT
gcc -O2 -o "$WORK/probe" "$HERE/mech.signal.probe.c" -lutil || exit 2

# rhx, as executeSkill is today: spawnSync, then a word on how it ended
cat > "$WORK/rhx.js" <<'EOF'
const { spawnSync } = require('node:child_process');
const [gate, form, skill] = process.argv.slice(2);
const ran = spawnSync(gate, ['gate', form, '--', 'bash', skill], { stdio: 'inherit' });
console.log(`rhx reads: status ${ran.status}, signal ${ran.signal}`);
process.exit(ran.status ?? 1);
EOF
printf 'sleep %s & sleep %s\n' "$MARK" "$MARK" > "$WORK/plain.sh"
printf 'trap "sleep 0.5; echo swept; exit 3" INT\nsleep %s & sleep %s\n' "$MARK" "$MARK" > "$WORK/traps.sh"
printf 'trap "" INT\nsleep %s & sleep %s; sleep %s\n' "$MARK" "$MARK" "$MARK" > "$WORK/ignores.sh"

export COUNT="pgrep -c -f '^sleep $MARK'"
trial() {
  echo "   │  │  └─ $("$WORK/probe" pty "$1" -- "$BUN" "$WORK/rhx.js" "$WORK/probe" "$2" "$WORK/$3.sh")"
  pkill -9 -f "$WORK/(probe gate|$3.sh)" > /dev/null 2>&1
  pkill -9 -f "^sleep $MARK" > /dev/null 2>&1
  return 0
}

echo "🔭 mech.signal.probe"
echo "   ├─ bun $("$BUN" --version), $(bash --version | head -n 1)"
for form in plain outlives; do
  echo "   ├─ a gate that $([ "$form" = plain ] && echo 'has no word on signals' || echo 'outlives them')"
  echo "   │  ├─ a skill with a background child, ctrl-c once"
  trial 1 "$form" plain
  echo "   │  ├─ a skill that sweeps up in a trap, and exits 3"
  trial 1 "$form" traps
  echo "   │  ├─ a skill that ignores ctrl-c"
  trial 1 "$form" ignores 5
done

# a caller may choose to ignore a signal, as nohup does: who still sees that choice? bit 1 is SIGHUP, bit 2 is SIGINT
cat > "$WORK/sees.js" <<'EOF'
const { spawnSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const seen = (text) => /SigIgn:\s*(\S+)/.exec(text)[1].slice(-2);
const child = spawnSync('cat', ['/proc/self/status']).stdout.toString();
console.log(`rhx reads ..${seen(readFileSync('/proc/self/status', 'utf8'))}, what it starts reads ..${seen(child)}`);
EOF
echo "   ├─ who sees that a caller chose to ignore SIGHUP and SIGINT"
echo "   │  ├─ by bun, no such choice = $("$BUN" "$WORK/sees.js")"
echo "   │  ├─ by bun = $(trap '' HUP INT; "$BUN" "$WORK/sees.js")"
echo "   │  └─ by node = $(trap '' HUP INT; node "$WORK/sees.js")"
printf 'sleep 7; echo "ran to its end"\n' > "$WORK/long.sh"
for form in outlives heeds; do
  (trap '' HUP; exec "$BUN" "$WORK/rhx.js" "$WORK/probe" "$form" "$WORK/long.sh") > "$WORK/said" & rhx=$!
  sleep 1
  pkill -HUP -f "^$WORK/probe gate $form"
  wait "$rhx"
  echo "   ├─ SIGHUP, which the caller of rhx ignores, sent to a gate that $form = $(tr '\n' ' ' < "$WORK/said")"
done
echo "   └─ done"
