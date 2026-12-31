#!/usr/bin/env bash
######################################################################
# .what = probe how systemd wakes a cron and a sock whose work is long
#
# .why  = systemd starts no second instance of a unit that is active. so a
#         cron longer than its period hides each tick from us, and is
#         started again the moment it ends, unless it says as it ends
#         which ticks it slept through. and a burst on a sock starts a
#         process per sender: systemd's own MaxConnections can cap those,
#         if a sender that was turned away tries again
#
# usage:
#   rhx mech.unit.run.probe          ~60 s
#
# guarantee:
#   - writes only units named rhachet-unitprobe-<pid>-*, and .temp/
#   - stops and removes each one, whatever happens
#   - exit 0 = probe printed, 2 = no user manager here
#
# .note = one process per sock (Accept=no) was tried first. bun 1.3.5 can't
#         take a listener from systemd, by its own error message
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

while [ $# -gt 0 ]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,23p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done

if ! systemctl --user show-environment > /dev/null 2>&1; then
  echo "✋ ConstraintError: no systemd user manager answers" >&2
  echo "   └─ fix: loginctl enable-linger, then log in again" >&2
  exit 2
fi

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(git rev-parse --show-toplevel)"
BUN="$(readlink -f "$ROOT/node_modules/.bin/bun")"
UNITS="$HOME/.config/systemd/user"
NAME="rhachet-unitprobe-$$"
DIR="$ROOT/.temp/unit run 100% $$"
SOCK="${XDG_RUNTIME_DIR:-/run/user/$UID}/$NAME.sock"
mkdir -p "$DIR" "$UNITS"
cleanup() {
  systemctl --user stop "$NAME-*" > /dev/null 2>&1 || true
  rm -f "$UNITS/$NAME"-* "$SOCK"
  systemctl --user daemon-reload > /dev/null 2>&1 || true
  systemctl --user reset-failed "$NAME-*" > /dev/null 2>&1 || true
  rm -rf "$DIR"
}
trap cleanup EXIT

# an earlier probe that was killed left its units: take those away
for left in "$UNITS"/rhachet-unitprobe-*; do
  [ -e "$left" ] || continue
  pid="${left##*/rhachet-unitprobe-}"; pid="${pid%%-*}"
  [ -d "/proc/$pid" ] && continue
  systemctl --user stop "rhachet-unitprobe-$pid-*" > /dev/null 2>&1 || true
  rm -f "$left"
done

# the two crons: work of 8 s on a tick each 3 s. `marks` says, as it ends, that each tick till now is met
printf '%s\n' '#!/bin/bash' \
  'tick=$(($(date +%s) / 3 * 3)); met=$(cat "$1.met" 2> /dev/null || echo 0)' \
  '[ "$tick" -le "$met" ] && exit 0' \
  'echo "$tick" > "$1.met"' \
  'echo "began, tick $((tick % 1000))" >> "$1"' 'sleep 8' \
  'if [ "$2" = marks ]; then' \
  '  now=$(($(date +%s) / 3 * 3)); echo "$now" > "$1.met"' \
  '  echo "ended, and $(((now - tick) / 3)) ticks slept through are marked skipped" >> "$1"' \
  'else echo "ended" >> "$1"; fi' > "$DIR/cron"
chmod +x "$DIR/cron"
cp "$SKILL_DIR/mech.unit.run.probe.js" "$DIR/ends.js"
D="${DIR//%/%%}"

unit() { printf '%s\n' "${@:2}" > "$UNITS/$NAME-$1"; }
for form in plain marks; do
  unit "$form.timer" '[Timer]' 'OnCalendar=*-*-* *:*:0/3' 'AccuracySec=100ms'
  unit "$form.service" '[Service]' 'Type=oneshot' "ExecStart=\"$D/cron\" \"$D/$form.log\" $form"
done
unit sock.socket '[Socket]' "ListenStream=$SOCK" 'SocketMode=0600' 'Accept=yes' 'MaxConnections=32' 'TriggerLimitIntervalSec=0'
unit sock@.service '[Service]' 'Type=exec' 'StandardInput=socket' 'StandardOutput=journal' 'StandardError=journal' \
  "WorkingDirectory=$D" "ExecStart=\"$BUN\" \"$D/ends.js\" wake \"$D/sock.log\" \"$D/lock\" 6"
unit where.service '[Service]' 'Type=exec' "WorkingDirectory=$D" 'ExecStart=/bin/bash -c "pwd; echo said on stderr >&2; exit 7"'
systemctl --user daemon-reload

echo "🔭 mech.unit.run.probe"
echo "   ├─ $(systemctl --version | head -n 1), bun $("$BUN" --version), load $(cut -d' ' -f1 /proc/loadavg)"

systemctl --user start "$NAME-sock.socket"
for again in 0 10; do
  : > "$DIR/replies"; : > "$DIR/sock.log"; : > "$DIR/most"
  node "$DIR/ends.js" send "$SOCK" first 10 > /dev/null
  begun=$(date +%s%N)
  (for _ in $(seq 100); do systemctl --user list-units --plain --no-legend "$NAME-sock@*" | wc -l >> "$DIR/most"; sleep 0.03; done) &
  counter=$!
  senders=()
  for n in $(seq 200); do timeout 20 node "$DIR/ends.js" send "$SOCK" "burst-$n" "$again" >> "$DIR/replies" & senders+=($!); done
  wait "${senders[@]}"
  took=$((($(date +%s%N) - begun) / 1000000))
  kill "$counter" 2> /dev/null; wait "$counter" 2> /dev/null
  echo "   ├─ 200 senders at once, MaxConnections=32, one that is turned away tries again for $again s"
  echo "   │  ├─ all answered in $took ms, node's own start in it"
  sort "$DIR/replies" | uniq -c | sed 's/^ */   │  ├─ /'
  echo "   │  ├─ kept, each once = $(grep '^kept burst' "$DIR/sock.log" | sort -u | wc -l), wakes at once at most = $(sort -n "$DIR/most" | tail -n 1)"
  sleep 7
  echo "   │  └─ the run that was alive before the burst = $(grep -c '^runner ended' "$DIR/sock.log") of $(grep -c '^runner began' "$DIR/sock.log") ended by itself"
done

echo "   ├─ what a sock's skill prints, by the id of the wake that ran it"
while read -r wake; do
  echo "   │  ├─ of one wake"
  journalctl --user --no-pager --output cat "_SYSTEMD_INVOCATION_ID=$wake" 2>&1 | sed "s/$$/<pid>/g; s/^/   │  │  ├─ /" | head -n 6
done < "$DIR/sock.log.wake"

echo "   ├─ a timer each 3 s, work of 8 s, for 26 s"
for form in plain marks; do systemctl --user start "$NAME-$form.timer"; done
sleep 26
for form in plain marks; do systemctl --user stop "$NAME-$form.timer"; done
sleep 9
echo "   │  ├─ it marks naught as it ends"
sed 's/^/   │  │  ├─ /' "$DIR/plain.log"
echo "   │  └─ it marks the ticks it slept through"
sed 's/^/   │     ├─ /' "$DIR/marks.log"

systemctl --user start "$NAME-where.service"
sleep 1
echo "   └─ a unit's dir and output, as the user's journal has them"
journalctl --user --no-pager --output cat --unit "$NAME-where.service" 2> /dev/null | sed "s/$$/<pid>/g; s/^/      ├─ /" | head -n 12
