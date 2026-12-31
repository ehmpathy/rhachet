#!/usr/bin/env bash
######################################################################
# .what = probe what a watcher is stuck in as it writes a ram cap below
#         what is in use, and how soon a watcher that is stuck can be ended
#
# .why  = the kernel reclaims and kills inside that very write, so whoever
#         writes it reads no clock till it returns. and a watcher under
#         `kill -STOP` reads none at all. both must end by a hand outside
#
# usage:
#   rhx mech.stuck.probe             ~10 s, 1 GiB of ram for a moment
#
# guarantee:
#   - makes only a node named rhachet.stuck.probe.<pid>, and removes it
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

ROOT="$(git rev-parse --show-toplevel)"
WORK="$ROOT/.temp/stuck.$$"
UIDN="$(id -u)"
NODE="/sys/fs/cgroup/user.slice/user-$UIDN.slice/user@$UIDN.service/rhachet.stuck.probe.$$"
mkdir -p "$WORK"
cleanup() {
  [ -d "$NODE" ] && echo 1 > "$NODE/cgroup.kill" 2> /dev/null
  sleep 0.3
  rmdir "$NODE"/run* "$NODE" 2> /dev/null
  rm -rf "$WORK"
  return 0
}
trap cleanup EXIT
mkdir "$NODE" 2> /dev/null || { echo "✋ ConstraintError: no node of the user's own can be made here" >&2; exit 2; }
echo '+memory' > "$NODE/cgroup.subtree_control" 2> /dev/null || { echo "✋ ConstraintError: no ram control in that node" >&2; exit 2; }

cat > "$WORK/hog.c" <<'C'
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
int main(int argc, char **argv) {
  size_t size = (size_t)atoi(argv[1]) << 20;
  char *all = malloc(size);
  for (size_t n = 0; n < size; n += 4096) all[n] = (char)(n >> 12 | 1);
  pause();
  return argc;
}
C
gcc -O0 -o "$WORK/hog" "$WORK/hog.c" || exit 2

now() { date +%s%N; }
since() { echo "$((($(now) - $1) / 1000000)) ms"; }
fill() {
  local n
  for n in 1 2 3 4 5 6 7 8; do
    mkdir -p "$NODE/run$n"
    echo 0 > "$NODE/run$n/memory.swap.max"
    echo 1 > "$NODE/run$n/memory.oom.group"
    bash -c "echo \$\$ > '$NODE/run$n/cgroup.procs'; exec '$WORK/hog' 128" 2> /dev/null &
  done
  sleep 2
}
used() { echo "$(($(cat "$NODE/memory.current") / 1048576)) MiB in use by $(cat "$NODE"/run*/cgroup.procs | wc -l)"; }

echo "🔭 mech.stuck.probe"
echo "   ├─ linux $(uname -r), load $(cut -d' ' -f1 /proc/loadavg)"
echo 0 > "$NODE/memory.swap.max"

fill
echo "   ├─ a cap of 64 MiB, written over $(used)"
begun=$(now)
(echo 67108864 > "$NODE/memory.max"; echo "$(since "$begun")" > "$WORK/took") & writer=$!
until [ "$(cat "$NODE/memory.max")" = 67108864 ]; do :; done
echo "   │  ├─ the new figure is read back after $(since "$begun")"
wait "$writer"
echo "   │  ├─ the write itself returned after $(cat "$WORK/took")"
echo "   │  └─ then = $(used)"

echo max > "$NODE/memory.max"
fill
echo "   ├─ the same, and its writer ended by kill -9 at once, over $(used)"
begun=$(now)
bash -c "echo 67108864 > '$NODE/memory.max'" 2> /dev/null & writer=$!
until [ "$(cat "$NODE/memory.max")" = 67108864 ]; do :; done
kill -9 "$writer" 2> /dev/null
wait "$writer" 2> /dev/null
echo "   │  ├─ the writer is gone after $(since "$begun")"
echo "   │  └─ then = $(used), its cap = $(cat "$NODE/memory.max")"

mkfifo "$WORK/words"
sleep 60 > "$WORK/words" & gate=$!
exec 7< "$WORK/words"
kill -STOP "$gate"
begun=$(now)
(sleep 1; kill -9 "$gate") 2> /dev/null &
read -r word <&7
echo "   └─ a watcher under kill -STOP, ended from outside 1 s later = its reader wakes after $(since "$begun"), with ${word:-no word}"
exec 7<&-
wait "$gate" 2> /dev/null
exit 0
