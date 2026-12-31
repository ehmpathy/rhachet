#!/usr/bin/env bash
######################################################################
# .what = probe how a skill called from inside a counted or fenced run gets its
#         counter and its gate, no root
#
# .why  = two facts the design rests on:
#         - may a process that is counted already be given a counter of its own?
#           if not, its caller's counter has to count for both
#         - may the outer gate hand its end of a call's socket to a program it
#           starts, which then reads from the kernel who called? if so, two
#           versions of the gate need to agree on one message alone
#
# usage:
#   rhx mech.fence.call.probe
#
# guarantee:
#   - writes only under .temp/mech.fence.call.probe.<pid>/, and one socket in the
#     runtime dir, both removed at exit
#   - no root, no install
#   - exit 0 = the probe ran, whatever it found; exit 2 = bad input
######################################################################
set -euo pipefail

while [[ $# -gt 0 ]]; do
  case "$1" in
    --repo | --role | --skill) shift; [[ "${1:-}" != --* && -n "${1:-}" ]] && shift ;;
    --help | -h)
      sed -n '2,21p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown argument: $1" >&2
      echo "   hint: rhx mech.fence.call.probe --help" >&2
      exit 2
      ;;
  esac
done
command -v gcc > /dev/null || { echo "✋ ConstraintError: gcc is absent, so the probe cannot be built here" >&2; exit 2; }

REPO_ROOT="$(git rev-parse --show-toplevel)"
cd "$REPO_ROOT"
WORK="$REPO_ROOT/.temp/mech.fence.call.probe.$$"
mkdir -p "$WORK/dir"
SOCKET="${XDG_RUNTIME_DIR:-/tmp}/mech.fence.call.probe.$$"
trap 'rm -rf -- "$WORK" "$SOCKET"' EXIT

cat > "$WORK/probe.c" <<'EOF'
#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <linux/filter.h>
#include <linux/seccomp.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/socket.h>
#include <sys/syscall.h>
#include <sys/un.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

/* a listener on one call that no one here makes, so no one has to answer it */
static int listener(void) {
  struct sock_filter f[] = {
    BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, nr)),
    BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, SYS_getpriority, 0, 1),
    BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_USER_NOTIF),
    BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ALLOW),
  };
  struct sock_fprog prog = { sizeof f / sizeof f[0], f };
  return syscall(SYS_seccomp, SECCOMP_SET_MODE_FILTER, SECCOMP_FILTER_FLAG_NEW_LISTENER, &prog);
}
static void nest(void) {
  if (fork()) { wait(NULL); return; }
  prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0);
  int one = listener();
  printf("   ├─ the first counter = %s\n", one >= 0 ? "granted" : strerror(errno));
  int two = listener();
  printf("   ├─ a second one, same process = %s\n", two >= 0 ? "granted" : strerror(errno));
  fflush(stdout);
  if (!fork()) {
    close(one);
    int three = listener();
    printf("   ├─ a second one, in a child = %s\n", three >= 0 ? "granted" : strerror(errno));
    fflush(stdout);
    _exit(0);
  }
  wait(NULL);
  _exit(0);
}

/* the callee's own gate, started by the outer one with the socket as fd 3 and a flag the outer one never heard of */
static int join(int argc, char **argv) {
  struct ucred who;
  socklen_t n = sizeof who;
  if (getsockopt(3, SOL_SOCKET, SO_PEERCRED, &who, &n)) return 1;
  char out[128], in[64] = { 0 };
  int k = snprintf(out, sizeof out, "go %d %s", who.pid, argc > 2 ? argv[2] : "-");
  if (write(3, out, k) != k) return 1;
  if (read(3, in, sizeof in - 1) <= 0) return 1;
  printf("   ├─ the gate it started = read the caller as pid %d, and then \"%s\"\n", who.pid, in);
  fflush(stdout);
  return 0;
}
static void hand(const char *self, const char *path) {
  struct sockaddr_un at = { .sun_family = AF_UNIX };
  strncpy(at.sun_path, path, sizeof at.sun_path - 1);
  int l = socket(AF_UNIX, SOCK_SEQPACKET | SOCK_CLOEXEC, 0);
  if (bind(l, (void *)&at, sizeof at) || listen(l, 4)) { perror("listen"); return; }
  pid_t inside = fork();
  if (!inside) {
    /* the parent makes the socket, and the child connects it: the kernel notes the child */
    int s = socket(AF_UNIX, SOCK_SEQPACKET | SOCK_CLOEXEC, 0), up[2];
    if (pipe(up)) _exit(1);
    pid_t child = fork();
    if (!child) {
      if (connect(s, (void *)&at, sizeof at)) _exit(1);
      char m[256];
      int n = snprintf(m, sizeof m, "%s%cjoin%c--of-a-later-version", self, 0, 0) + 1;
      if (write(s, m, n) != n) _exit(1);
      if (write(up[1], "c", 1) != 1) _exit(1);
      _exit(7);
    }
    char c, word[128] = { 0 };
    if (read(up[0], &c, 1) != 1 || read(s, word, sizeof word - 1) <= 0) _exit(1);
    int st;
    waitpid(child, &st, 0);
    printf("   ├─ inside = the child is pid %d; its parent read \"%s\"\n", child, word);
    fflush(stdout);
    char e[32];
    int n = snprintf(e, sizeof e, "exit %d", WEXITSTATUS(st));
    if (write(s, e, n) != n) _exit(1);
    _exit(0);
  }
  int s = accept4(l, NULL, NULL, SOCK_CLOEXEC);
  char m[256], *args[8] = { 0 };
  ssize_t n = read(s, m, sizeof m);
  int k = 0;
  for (char *p = m; p < m + n && k < 7; p += strlen(p) + 1) args[k++] = p;
  if (!fork()) {
    dup2(s, 3);
    execv(args[0], args);
    _exit(127);
  }
  close(s);
  while (wait(NULL) > 0) ;
}

/* what it costs to ask which dir an open file is in */
static void whose(const char *dir) {
  char p[512], link[64], at[512];
  snprintf(p, sizeof p, "%s/f", dir);
  int fd = open(p, O_CREAT | O_WRONLY, 0600);
  snprintf(link, sizeof link, "/proc/%d/fd/%d", getpid(), fd);
  struct timespec a, b;
  clock_gettime(CLOCK_MONOTONIC, &a);
  ssize_t n = 0;
  for (int i = 0; i < 100000; i++) n = readlink(link, at, sizeof at - 1);
  clock_gettime(CLOCK_MONOTONIC, &b);
  at[n > 0 ? n : 0] = 0;
  printf("   └─ which file a write goes to = %s, in %ld ns\n", strcmp(at, p) ? "NOT read" : "read by its path",
    ((b.tv_sec - a.tv_sec) * 1000000000L + b.tv_nsec - a.tv_nsec) / 100000);
}

int main(int argc, char **argv) {
  if (argc > 1 && !strcmp(argv[1], "join")) return join(argc, argv);
  setvbuf(stdout, NULL, _IOLBF, 0);
  nest();
  hand(argv[1], argv[2]);
  whose(argv[3]);
  return 0;
}
EOF
if ! gcc -O2 -Wall -o "$WORK/probe" "$WORK/probe.c" 2> "$WORK/err"; then
  echo "💥 MalfunctionError: the probe does not compile here" >&2
  cat "$WORK/err" >&2
  exit 1
fi

echo "🔬 mech.fence.call.probe"
echo "   ├─ kernel = $(uname -r) · load = $(cut -d' ' -f1-3 /proc/loadavg)"
"$WORK/probe" "$WORK/probe" "$SOCKET" "$WORK/dir"
