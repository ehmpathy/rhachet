#!/usr/bin/env bash
######################################################################
# .what = prove, with no root, how a sock's address can sit in a deep
#         worktree when a unix socket path fits 107 bytes at most
#
# .why  = a sock is `.agent/.socks/<source>.sock` in its worktree, and
#         a real worktree's path alone can pass that limit
#
# usage:
#   rhx mech.sock.path.probe
#
# guarantee:
#   - makes only units it names rhachetsockprobe*, under this user's
#     own manager, and removes every one at exit
#   - exit 0 = probe ran, each verdict printed; 2 = host unfit
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

while [ $# -gt 0 ]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,16p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done

if ! systemctl --user show-environment > /dev/null 2>&1; then
  echo "✋ ConstraintError: no systemd --user manager answers this user" >&2
  echo "   └─ fix: run from a seat that systemd started for the user" >&2
  exit 2
fi

P="rhachetsockprobe$$"
UNITS="$HOME/.config/systemd/user"
DEEP="$PWD/.temp/$P/a-worktree-with-a-long-name-as-real-ones-have/.agent/.socks"
LONG="$DEEP/github.events.sock"
SHORT="$XDG_RUNTIME_DIR/$P.sock"
GOT="$PWD/.temp/$P/got"

cleanup() {
  systemctl --user stop "${P}a.socket" "${P}b.socket" > /dev/null 2>&1
  rm -f "$UNITS/${P}a.socket" "$UNITS/${P}a@.service" "$UNITS/${P}b.socket" "$UNITS/${P}b@.service" "$SHORT"
  systemctl --user daemon-reload > /dev/null 2>&1
  systemctl --user reset-failed "${P}*" > /dev/null 2>&1
  rm -rf "$PWD/.temp/$P"
  return 0
}
trap cleanup EXIT
mkdir -p "$DEEP" "$UNITS"

send() {
  node -e '
    const net = require("net");
    const socket = net.connect(process.argv[1]);
    socket.on("connect", () => socket.end("{\"exid\":\"1\"}\n"));
    socket.on("error", (error) => { console.log(error.code); process.exit(1); });
    socket.on("close", () => { console.log("sent"); process.exit(0); });
  ' "$1" 2>&1 | tail -n 1 | head -c 160
}

service() {
  printf '[Service]\nExecStart=/bin/sh -c "cat >> %s"\nStandardInput=socket\nStandardOutput=null\n' "$GOT" > "$UNITS/$1@.service"
}

# way 1: bind at the long path itself
service "${P}a"
printf '[Socket]\nListenStream=%s\nAccept=yes\n' "$LONG" > "$UNITS/${P}a.socket"
systemctl --user daemon-reload
systemctl --user start "${P}a.socket" > /dev/null 2>&1
WAY1=$(systemctl --user show -p ActiveState --value "${P}a.socket")
WAY1_WHY=$(systemctl --user show -p LoadState -p Result "${P}a.socket" | tr '\n' ' ')
systemctl --user stop "${P}a.socket" > /dev/null 2>&1

# way 2: bind at a short path in the runtime dir, and let systemd link the long one to it
service "${P}b"
printf '[Socket]\nListenStream=%s\nSymlinks=%s\nSocketMode=0600\nAccept=yes\n' "$SHORT" "$LONG" > "$UNITS/${P}b.socket"
systemctl --user daemon-reload
systemctl --user start "${P}b.socket" > /dev/null 2>&1
WAY2=$(systemctl --user show -p ActiveState --value "${P}b.socket")
LINK=$(readlink "$LONG" 2> /dev/null || echo none)
MODE=$(stat -c %a "$SHORT" 2> /dev/null || echo none)

BY_SHORT=$(send "$SHORT")
BY_LONG=$(send "$LONG")
BY_RESOLVED=$(send "$(readlink -f "$LONG")")
BY_RELATIVE=$(cd "$DEEP/../.." && send ".agent/.socks/github.events.sock")
sleep 1
LINES=$(wc -l < "$GOT" 2> /dev/null || echo 0)

# what a stop leaves behind
systemctl --user stop "${P}b.socket" > /dev/null 2>&1
AFTER_LINK=$([ -L "$LONG" ] && echo 'link stays' || echo 'link gone')
AFTER_SOCK=$([ -S "$SHORT" ] && echo 'socket stays' || echo 'socket gone')

echo "🧮 mech.sock.path.probe"
echo "   ├─ host = $(systemctl --version | head -n 1)"
echo "   ├─ the address = ${#LONG} bytes, of the 107 that fit"
echo "   ├─ this worktree alone = ${#PWD} bytes"
echo "   ├─ way 1, bound at the address itself = $WAY1 ($WAY1_WHY)"
echo "   └─ way 2, bound in the runtime dir, the address a link to it"
echo "      ├─ status = $WAY2 · mode $MODE · link to $LINK"
echo "      ├─ an event sent to the short path = $BY_SHORT"
echo "      ├─ to the address, whole = $BY_LONG"
echo "      ├─ to the address, once its link is followed = $BY_RESOLVED"
echo "      ├─ to the address, relative to the worktree = $BY_RELATIVE"
echo "      ├─ events that reached a run = $LINES"
echo "      └─ after a stop = $AFTER_LINK, $AFTER_SOCK"
