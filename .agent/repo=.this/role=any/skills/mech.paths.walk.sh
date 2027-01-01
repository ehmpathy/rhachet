#!/usr/bin/env bash
######################################################################
# .what = walk the critical paths of the mechs as a person would, on the
#         built cli, the real gate, and the real systemd, and print each
#         command beside every word it said and how it ended
#
# .why  = a test asserts on a word or two of an answer. whether the whole
#         reads well, and names the next move, takes a read of it
#
# usage:
#   rhx mech.paths.walk                  each path, ~3 min
#   rhx mech.paths.walk --path call      one of: call, hook, leave, width, cron, sock, repo
#
# guarantee:
#   - runs in a repo and a home of its own, under /tmp; both go as it ends
#   - its timers and sockets, and what they wake, are stopped and removed
#   - asserts naught; exit 0 = walked, 2 = a bad flag
######################################################################
set -uo pipefail

ONLY=""
while [ $# -gt 0 ]; do
  case "$1" in
    --path) ONLY="$2"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,19p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done
PATHS="call hook leave width cron sock repo"
case " $PATHS " in
  *" ${ONLY:-call} "*) ;;
  *) echo "✋ ConstraintError: no path '$ONLY'; one of: $PATHS" >&2; exit 2 ;;
esac

ROOT="$(git rev-parse --show-toplevel)"
HOME_REAL="$HOME"
UNITS="$HOME_REAL/.config/systemd/user"
TREE="$(mktemp -d /tmp/surfshop.XXXXXX)"
HOME="$(mktemp -d /tmp/surfer.XXXXXX)"
export HOME DOCKER_CONFIG="${DOCKER_CONFIG:-$HOME_REAL/.docker}" NO_COLOR=1
for name in $(compgen -e | grep -E '^(RHACHET_|CLAUDE)'); do unset "$name"; done
mkdir -p "$UNITS" "$HOME/.config/systemd"
ln -s "$UNITS" "$HOME/.config/systemd/user"

HASH=""
setTidy() {
  cd /
  if [ -n "$HASH" ]; then
    systemctl --user stop "rhachet-$HASH-*.timer" "rhachet-$HASH-*.socket" > /dev/null 2>&1
    systemctl --user kill --signal=KILL "rhachet-$HASH-*.service" > /dev/null 2>&1
    rm -rf "$UNITS/rhachet-$HASH"-* "$UNITS"/*.target.wants/"rhachet-$HASH"-*
    systemctl --user daemon-reload
  fi
  pkill -9 -f "$TREE" > /dev/null 2>&1
  rm -rf "$TREE" "$HOME"
}
trap setTidy EXIT

cd "$TREE" || exit 1
ROLE=".agent/repo=.this/role=any"
git init -q .
mkdir -p "$ROLE/skills" node_modules/.bin
ln -s "$ROOT/bin/rhx" node_modules/.bin/rhx
ln -s "$ROOT/bin/run" node_modules/.bin/rhachet
ln -s "$ROOT" node_modules/rhachet
ln -s "$ROOT/node_modules/rhachet-brains-anthropic" node_modules/rhachet-brains-anthropic
echo '{"name":"surfshop","devDependencies":{"rhachet-brains-anthropic":"*"}}' > package.json
printf '%s\n' 'budget:' '  tokens: 5_000' 'always:' '  skills:' '    ref:' '      - skills/*.sh' > "$ROLE/boot.yml"
PATH="$TREE/node_modules/.bin:$PATH"

# run it, and print it as a terminal would
say() {
  printf '\n$ %s\n' "$*"
  local code=0
  "$@" 2>&1 || code=$?
  echo "(exit $code)"
}
putSkill() { printf '#!/usr/bin/env bash\n%s\n' "$2" > "$ROLE/skills/$1.sh"; chmod +x "$ROLE/skills/$1.sh"; }
putMech() { cat > "$ROLE/mech.yml"; printf '\n$ cat %s\n' "$ROLE/mech.yml"; cat "$ROLE/mech.yml"; }
title() { printf '\n\n######## %s ########\n' "$*"; }
walks() { [ -z "$ONLY" ] || [ "$ONLY" = "$1" ]; }

# fire one event, by the one command that the init gave claude for it
fire() {
  local event="$1" payload="$2" code=0 command
  command="$(jq -r ".hooks.$event[0].hooks[0].command" .claude/settings.of.repo.json)"
  printf '\n[claude fires %s] %s\n' "$event" "$payload"
  printf '%s' "$payload" | CLAUDE_PROJECT_DIR="$TREE" CLAUDE_CONFIG_DIR="$TREE/.claude" bash -c "$command" 2>&1 || code=$?
  echo "(exit $code)"
}
stop() { fire Stop '{"hook_event_name":"Stop","session_id":"e1a7c0de-0000-4000-8000-000000000001","stop_hook_active":false}'; }
bashCall() { fire PreToolUse "{\"hook_event_name\":\"PreToolUse\",\"cwd\":\"$TREE\",\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"$1\"}}"; }

# what systemd wakes has none of this env, so it's told of this home
setWakesHere() {
  HASH="$(ls "$UNITS" | while read -r unit; do
    grep -qs "$TREE" "$UNITS/$unit" && echo "$unit"
  done | head -n 1 | sed -E 's/^rhachet-([0-9a-f]+)-.*/\1/')"
  for dir in "rhachet-$HASH-.service.d" "rhachet-$HASH-@.service.d"; do
    mkdir -p "$UNITS/$dir"
    printf '[Service]\nEnvironment=HOME=%s\n' "$HOME" > "$UNITS/$dir/home.conf"
  done
  systemctl --user daemon-reload
}

SOUND='echo "12 waves counted"'
LOOPED='while :; do sleep 0.1; done'
putSkill wave.count "$SOUND"

if walks call; then
  title "call: from no budget, to a strike, to a quarantine, to the cure"
  say rhx init
  say rhx wave.count
  say rhx roles mech cost
  putMech <<'YML'
skills:
  wave.count: { budget: { time: { wall: PT3S, cpu: soon } } }
YML
  say rhx init
  putMech <<'YML'
skills:
  wave.count: { budget: { time: { wall: PT3S, cpu: PT30S } } }
YML
  say rhx init
  say rhx wave.count
  echo; echo "(a change has it loop)"
  putSkill wave.count "$LOOPED"
  say rhx wave.count
  say rhx wave.count
  say rhx wave.count
  say rhx wave.count
  stop
  say rhx roles mech quarantine get
  say rhx roles mech quarantine del --skill wave.count
  echo; echo "(the loop is cured)"
  putSkill wave.count "$SOUND"
  say rhx roles mech quarantine del --skill wave.count --mode apply
  say rhx wave.count
  stop
  say rhx roles mech ledger
  say rhx roles mech cost --skill wave.count
  say rhx roles mech statistics --by clone
  say rhx roles mech statistics --scope grove
fi

if walks hook; then
  title "hook: a guard that breaks, and the clone it stops"
  putSkill guard.reef "$LOOPED"
  putMech <<'YML'
skills:
  guard.reef: { budget: { time: { wall: PT1S } } }
triggs:
  hook:
    - source: hook://brain.onTool
      filter: { what: 'Bash', when: before }
      invoke: rhx guard.reef
YML
  say rhx init --hooks
  bashCall pwd
  bashCall pwd
  bashCall pwd
  bashCall pwd
  bashCall "rhx roles mech quarantine get"
  stop
  putSkill guard.reef 'exit 0'
  say rhx roles mech quarantine del --skill guard.reef --mode apply
  bashCall pwd
fi

if walks leave; then
  title "leave: a process left alive, and then a keeper that may leave one"
  putSkill tide.feed 'setsid sleep 300 > /dev/null 2>&1 < /dev/null &
echo "the feed is up"'
  putMech <<'YML'
skills:
  tide.feed: { budget: { time: { wall: PT10S } } }
YML
  say rhx tide.feed
  putMech <<'YML'
skills:
  tide.feed:
    keeper: { reason: the tests read the tide from it }
    budget: { iron: { ram.size: MiB 64 } }
YML
  echo; echo "(a slip: that key as a report has it, and not as a file does)"
  say rhx init
  putMech <<'YML'
skills:
  tide.feed:
    keeper: { reason: the tests read the tide from it }
    budget: { iron: { ram: { size: MiB 64 } } }
YML
  say rhx init
  say rhx tide.feed
  stop
  say rhx roles skills keepers get
  say rhx roles mech statistics
  say rhx roles mech cost --skill tide.feed
  say rhx roles skills keepers del --skill tide.feed
fi

if walks width; then
  title "width: one more than may run at once"
  putSkill crew.poll 'sleep 4; echo polled'
  putMech <<'YML'
skills:
  crew.poll: { budget: { proc: { width: TASK 1 } } }
YML
  say rhx init
  rhx crew.poll > /dev/null 2>&1 &
  sleep 2
  say rhx crew.poll
  wait
  say rhx crew.poll
fi

if walks cron; then
  title "cron: by the clock, each minute"
  putSkill tide.log 'cat >> tides.log; echo "the tide is noted"'
  putMech <<'YML'
skills:
  tide.log: { budget: { time: { wall: PT10S } } }
triggs:
  cron:
    - source: rhx get cron://PT1M --output echo
      invoke: rhx tide.log
YML
  say rhx init
  setWakesHere
  say rhx get cron://PT1M
  echo; echo "(some minutes go by)"
  for _ in $(seq 1 150); do [ -s tides.log ] && break; sleep 1; done
  sleep 2
  say cat tides.log
  say rhx get cron://PT1M
  slug="$(rhx get cron://PT1M | grep -oE -- '--invocation [^ ]+' | head -n 1 | cut -d' ' -f2)"
  say rhx roles mech ledger --invocation "$slug"
fi

if walks sock; then
  title "sock: by an event"
  putSkill tide.log 'cat >> events.log; echo "the event is noted"'
  putMech <<'YML'
skills:
  tide.log: { budget: { time: { wall: PT10S } } }
triggs:
  sock:
    - source: rhx get sock://tide.events --output echo
      filter: null
      invoke: rhx tide.log
YML
  say rhx init
  [ -n "$HASH" ] || setWakesHere
  echo; echo "(a slip: its exid beside the event, and not in it)"
  say rhx set sock://tide.events --exid buoy:1 --what '{"kind":"tide","body":{"height":"2m"}}'
  say rhx set sock://tide.events --what '{"exid":"buoy:1","kind":"tide","body":{"height":"2m"}}'
  for _ in $(seq 1 30); do [ -s events.log ] && break; sleep 1; done
  sleep 2
  say cat events.log
  say rhx get sock://tide.events
  say rhx get sock://tide.events --exid buoy:1
fi

if walks repo; then
  title "repo: the repo's own cap, over a role that has none"
  putSkill wave.count "$LOOPED"
  printf '{}\n' > "$ROLE/mech.yml"
  printf '%s\n' 'budget:' '  per:' '    maximum: { time: { wall: PT2S } }' > .agent/budget.mech.yml
  say cat .agent/budget.mech.yml
  say rhx init
  say rhx wave.count
fi
