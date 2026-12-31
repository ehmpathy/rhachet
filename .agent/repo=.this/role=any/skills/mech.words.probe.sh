#!/usr/bin/env bash
######################################################################
# .what = probe where a skill's stderr can go, so that no process it
#         leaves alive can fill a disk with it
#
# .why  = a file that is removed as the run ends still grows, unseen, for
#         as long as a kept process has it open. a pipe breaks as its
#         reader ends. the user's journal takes a stream from any program,
#         has a cap of its own, and outlives the run
#
# usage:
#   rhx mech.words.probe             ~6 s
#
# guarantee:
#   - writes only under .temp/, and some lines into the user's own journal
#   - ends each process it starts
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
WORK="$ROOT/.temp/words.$$"
TAG="rhachet-wordsprobe-$$"
mkdir -p "$WORK"
trap 'pkill -9 -f "$WORK/kept.sh" > /dev/null 2>&1; rm -rf "$WORK"' EXIT

# a gate: gives its child the journal as stderr, waits, and ends
cat > "$WORK/gate.c" <<'C'
#include <stdio.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/un.h>
#include <sys/wait.h>
#include <unistd.h>
int main(int argc, char **argv) {
  struct sockaddr_un to = {.sun_family = AF_UNIX};
  strcpy(to.sun_path, "/run/systemd/journal/stdout");
  int fd = socket(AF_UNIX, SOCK_STREAM, 0);
  if (connect(fd, (struct sockaddr *)&to, sizeof to)) return perror("connect"), 2;
  /* identifier, unit, priority, level prefix, to syslog, to kmsg, to console */
  dprintf(fd, "%s\n\n6\n0\n0\n0\n0\n", argv[1]);
  shutdown(fd, SHUT_RD);
  pid_t pid = fork();
  if (pid == 0) {
    dup2(fd, 2);
    close(fd);
    execvp(argv[2], argv + 2);
    _exit(127);
  }
  int how = 0;
  waitpid(pid, &how, 0);
  return WEXITSTATUS(how);
}
C
gcc -O2 -o "$WORK/gate" "$WORK/gate.c" || exit 2
printf '%s\n' 'sleep 2; echo "kept: said after its run ended" >&2; sleep 1' > "$WORK/kept.sh"
printf '%s\n' "setsid bash '$WORK/kept.sh' & disown" 'echo "skill: the port is taken" >&2' 'exit 7' > "$WORK/skill.sh"

ask() { journalctl --user --no-pager --output cat --identifier "$TAG" 2>&1; }
since() { echo "$((($(date +%s%N) - $1) / 1000000)) ms"; }

echo "🔭 mech.words.probe"
echo "   ├─ $(systemctl --version | head -n 1)"
begun=$(date +%s%N)
"$WORK/gate" "$TAG" bash "$WORK/skill.sh"
code=$?
echo "   ├─ the run ended with $code, after $(since "$begun")"
begun=$(date +%s%N)
said="$(ask)"
echo "   ├─ read back at once, in $(since "$begun") = ${said:-naught}"
sleep 3
echo "   ├─ 3 s later, with the gate gone:"
ask | sed 's/^/   │  ├─ /'
echo "   └─ the journal = $(journalctl --user --disk-usage 2>&1 | head -n 1)"
