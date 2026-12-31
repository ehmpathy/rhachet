#!/usr/bin/env bash
######################################################################
# .what = probe a hard cap on the bytes a run keeps on disk, no root, no timer
#
# .why  = `iron.disk.size` needs an enforcer (F81). the kernel can hand each
#         write call to a counter before it lands (seccomp user notification);
#         this says whether that caps a dir's total, what slips past, and what
#         each write costs. it also lists what a fuse image would need here
#
# usage:
#   rhx mech.disk.size.probe
#
# .note = the counter spends the call's length from what is left, and scans the
#         dir only once the run has written that much, so a scan is paid for by
#         the bytes that caused it. a file counts by its length, not its blocks:
#         an end moves only through a counted call, so mmap adds naught unseen
#
# guarantee:
#   - writes only under .temp/mech.disk.size.probe.<pid>/, removed at exit
#   - no root, no install; an absent tool is reported, never fetched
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
      echo "   hint: rhx mech.disk.size.probe --help" >&2
      exit 2
      ;;
  esac
done
command -v gcc > /dev/null || { echo "✋ ConstraintError: gcc is absent, so the counter cannot be built here" >&2; exit 2; }

REPO_ROOT="$(git rev-parse --show-toplevel)"
cd "$REPO_ROOT"
WORK="$REPO_ROOT/.temp/mech.disk.size.probe.$$"
OWN="$WORK/own"
mkdir -p "$OWN"
trap 'rm -rf -- "$WORK"' EXIT

echo "🔬 mech.disk.size.probe"
echo "   ├─ kernel = $(uname -r) · filesystem = $(stat -f -c %T "$OWN")"
echo "   ├─ io_uring_disabled = $(cat /proc/sys/kernel/io_uring_disabled 2>/dev/null || echo absent)"
echo "   ├─ user controllers = $(cat "/sys/fs/cgroup/user.slice/user-$(id -u).slice/user@$(id -u).service/cgroup.controllers" 2>/dev/null || echo unread)"
echo "   ├─ a fuse image would need"
echo "   │  ├─ /dev/fuse = $([ -w /dev/fuse ] && echo writable || echo absent or closed)"
for tool in fusermount3 fuse2fs mkfs.ext4 squashfuse; do
  echo "   │  ├─ $tool = $(command -v "$tool" || ls "/usr/sbin/$tool" 2>/dev/null || echo absent)"
done
echo "   │  └─ mount helper setuid = $([ -u "$(command -v fusermount3 || echo /nonexistent)" ] && echo yes || echo no)"

cat > "$WORK/capped.c" <<'EOF'
#define _GNU_SOURCE
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <ftw.h>
#include <linux/audit.h>
#include <linux/filter.h>
#include <linux/seccomp.h>
#include <poll.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <sys/prctl.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/syscall.h>
#include <sys/uio.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

static long long cap, left, found;
static const char *dir;
static long calls, scans, refused;

static int visit(const char *p, const struct stat *st, int t, struct FTW *f) {
  (void)p; (void)t; (void)f;
  long long blocks = (long long)st->st_blocks * 512;
  found += blocks > st->st_size ? blocks : st->st_size;
  return 0;
}
/* a file unlinked while open has no name in the dir, yet keeps its bytes: find it by its fd */
static pid_t seen[4096];
static int nseen;
static void note(pid_t pid) {
  for (int i = 0; i < nseen; i++) if (seen[i] == pid) return;
  if (nseen < 4096) seen[nseen++] = pid;
}
static void nameless(void) {
  static ino_t inodes[4096];
  int n = 0, live = 0;
  for (int i = 0; i < nseen; i++) {
    char p[64];
    snprintf(p, sizeof p, "/proc/%d/fd", seen[i]);
    DIR *d = opendir(p);
    if (!d) continue;
    seen[live++] = seen[i];
    struct dirent *e; struct stat st;
    while ((e = readdir(d))) {
      if (fstatat(dirfd(d), e->d_name, &st, 0) || !S_ISREG(st.st_mode) || st.st_nlink) continue;
      int dup = 0;
      for (int k = 0; k < n; k++) if (inodes[k] == st.st_ino) dup = 1;
      if (dup || n == 4096) continue;
      inodes[n++] = st.st_ino;
      visit(NULL, &st, 0, NULL);
    }
    closedir(d);
  }
  nseen = live;
}
static void scan(void) {
  found = 0; scans++;
  nftw(dir, visit, 64, FTW_PHYS);
  nameless();
  left = cap - found;
}
static int isfile(pid_t pid, int fd, struct stat *st) {
  char p[64];
  snprintf(p, sizeof p, "/proc/%d/fd/%d", pid, fd);
  return stat(p, st) == 0 && S_ISREG(st->st_mode);
}
static long long bounded(pid_t pid, int src, long long len) {
  struct stat st;
  if (isfile(pid, src, &st)) return len < st.st_size ? len : st.st_size;
  return len < (1 << 20) ? len : (1 << 20);
}
static long long iovlen(pid_t pid, unsigned long at, int n) {
  struct iovec v[1024];
  if (n < 0 || n > 1024) return 1 << 20;
  struct iovec l = { v, n * sizeof v[0] }, r = { (void *)at, n * sizeof v[0] };
  if (process_vm_readv(pid, &l, 1, &r, 1, 0) != (ssize_t)l.iov_len) return 1 << 20;
  long long sum = 0;
  for (int i = 0; i < n; i++) sum += v[i].iov_len;
  return sum;
}
/* how many bytes this call may add to a file on disk */
static long long adds(struct seccomp_notif *q) {
  __u64 *a = q->data.args;
  struct stat st;
  switch (q->data.nr) {
    case SYS_write: case SYS_pwrite64: return isfile(q->pid, a[0], &st) ? (long long)a[2] : 0;
    case SYS_writev: case SYS_pwritev: case SYS_pwritev2:
      return isfile(q->pid, a[0], &st) ? iovlen(q->pid, a[1], a[2]) : 0;
    case SYS_ftruncate:
      return isfile(q->pid, a[0], &st) && (long long)a[1] > st.st_size ? (long long)a[1] - st.st_size : 0;
    case SYS_truncate: return a[1] ? (long long)a[1] : 0;
    case SYS_fallocate: return isfile(q->pid, a[0], &st) ? (long long)a[3] : 0;
    case SYS_sendfile: return isfile(q->pid, a[0], &st) ? bounded(q->pid, a[1], a[3]) : 0;
    case SYS_copy_file_range: case SYS_splice:
      return isfile(q->pid, a[2], &st) ? bounded(q->pid, a[0], a[4]) : 0;
  }
  return 0;
}
/* a rate: delay the answer to a write until its bytes are due */
static double rate, due;
static double now(void) {
  struct timespec t;
  clock_gettime(CLOCK_MONOTONIC, &t);
  return t.tv_sec + t.tv_nsec / 1e9;
}
static void pace(long long n) {
  double t = now();
  if (due < t) due = t;
  if (due - t > 0.001) usleep((useconds_t)((due - t) * 1e6));
  due += n / rate;
}
static int filter(void) {
  static const int nrs[] = { SYS_write, SYS_pwrite64, SYS_writev, SYS_pwritev, SYS_pwritev2,
    SYS_ftruncate, SYS_truncate, SYS_fallocate, SYS_sendfile, SYS_copy_file_range, SYS_splice };
  int n = sizeof nrs / sizeof nrs[0], k = 0;
  struct sock_filter f[64];
  f[k++] = (struct sock_filter)BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, arch));
  f[k++] = (struct sock_filter)BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, AUDIT_ARCH_X86_64, 1, 0);
  f[k++] = (struct sock_filter)BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ERRNO | ENOSYS);
  f[k++] = (struct sock_filter)BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, nr));
  f[k++] = (struct sock_filter)BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, SYS_io_uring_setup, 0, 1);
  f[k++] = (struct sock_filter)BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ERRNO | ENOSYS);
  for (int i = 0; i < n; i++)
    f[k++] = (struct sock_filter)BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, nrs[i], n - i, 0);
  f[k++] = (struct sock_filter)BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ALLOW);
  f[k++] = (struct sock_filter)BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_USER_NOTIF);
  struct sock_fprog prog = { k, f };
  return syscall(SYS_seccomp, SECCOMP_SET_MODE_FILTER, SECCOMP_FILTER_FLAG_NEW_LISTENER, &prog);
}
int main(int argc, char **argv) {
  if (argc < 5) return 2;
  cap = atoll(argv[1]); dir = argv[2];
  if (getenv("CAPPED_RATE")) rate = atof(getenv("CAPPED_RATE"));
  int pair[2];
  if (socketpair(AF_UNIX, SOCK_SEQPACKET | SOCK_CLOEXEC, 0, pair)) { perror("socketpair"); return 1; }
  /* a detached child stays below this process, so its memory stays readable */
  prctl(PR_SET_CHILD_SUBREAPER, 1, 0, 0, 0);
  pid_t child = fork();
  char c = 0, buf[CMSG_SPACE(sizeof(int))] = { 0 };
  struct iovec io = { &c, 1 };
  struct msghdr m = { .msg_iov = &io, .msg_iovlen = 1, .msg_control = buf, .msg_controllen = sizeof buf };
  if (!child) {
    prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0);
    int fd = filter();
    if (fd < 0) { perror("seccomp"); _exit(125); }
    struct cmsghdr *h = CMSG_FIRSTHDR(&m);
    h->cmsg_level = SOL_SOCKET; h->cmsg_type = SCM_RIGHTS; h->cmsg_len = CMSG_LEN(sizeof fd);
    memcpy(CMSG_DATA(h), &fd, sizeof fd);
    if (sendmsg(pair[1], &m, 0) < 0) _exit(125);
    close(fd);
    execvp(argv[4], argv + 4);
    _exit(127);
  }
  close(pair[1]);
  int fd = -1, status = 0;
  if (recvmsg(pair[0], &m, 0) > 0 && CMSG_FIRSTHDR(&m)) memcpy(&fd, CMSG_DATA(CMSG_FIRSTHDR(&m)), sizeof fd);
  if (fd < 0) { fprintf(stderr, "no listener\n"); return 125; }
#ifndef SECCOMP_IOCTL_NOTIF_SET_FLAGS
#define SECCOMP_IOCTL_NOTIF_SET_FLAGS SECCOMP_IOW(4, __u64)
#endif
  /* linux 6.6: wake the counter on the writer's own core, so no idle core is roused per call */
  if (!getenv("CAPPED_NO_SYNC")) ioctl(fd, SECCOMP_IOCTL_NOTIF_SET_FLAGS, 1UL);
  scan();
  struct pollfd p = { fd, POLLIN, 0 };
  while (poll(&p, 1, -1) > 0 || errno == EINTR) {
    if (!(p.revents & POLLIN)) { if (p.revents) break; else continue; }
    struct seccomp_notif q; struct seccomp_notif_resp r;
    memset(&q, 0, sizeof q); memset(&r, 0, sizeof r);
    if (ioctl(fd, SECCOMP_IOCTL_NOTIF_RECV, &q)) continue;
    calls++;
    long long n = adds(&q);
    if (n) note(q.pid);
    if (n > left) scan();
    r.id = q.id;
    if (rate && n && n <= left) pace(n);
    if (n > left) { refused++; r.error = -ENOSPC; }
    else { left -= n; r.flags = SECCOMP_USER_NOTIF_FLAG_CONTINUE; }
    ioctl(fd, SECCOMP_IOCTL_NOTIF_SEND, &r);
  }
  waitpid(child, &status, 0);
  if (getenv("CAPPED_STATS")) fprintf(stderr, "calls %ld, scans %ld, refused %ld\n", calls, scans, refused);
  return WIFEXITED(status) ? WEXITSTATUS(status) : 128 + WTERMSIG(status);
}
EOF
if ! gcc -O2 -Wall -o "$WORK/capped" "$WORK/capped.c" 2> "$WORK/err"; then
  echo "   └─ the counter does not compile here = $(head -c 600 "$WORK/err" | tr '\n' ' ')"
  exit 0
fi
echo "   ├─ counter = $(stat -c %s "$WORK/capped") bytes"
echo "   │"

MIB=$((1024 * 1024))
CAP=$((64 * MIB))
head -c $((200 * MIB)) /dev/zero > "$WORK/source"

# run one act under the cap, then read what is left on disk
attempt() {
  local name="$1" act="$2" code=0
  rm -rf -- "$OWN"; mkdir -p "$OWN"
  CAPPED_STATS=1 OWN="$OWN" SOURCE="$WORK/source" WORK="$WORK" timeout 120 \
    "$WORK/capped" "$CAP" "$OWN" -- bash -c "$act" > "$WORK/out" 2> "$WORK/err" || code=$?
  local bytes; bytes=$(du -sb "$OWN" | cut -f1)
  local blocks; blocks=$(du -sB1 "$OWN" | cut -f1)
  local most=$bytes; (( blocks > most )) && most=$blocks
  local verdict="within the cap"; (( most > CAP )) && verdict="PAST the cap by $(( (most - CAP) / 1024 )) KiB"
  echo "   │  ├─ $name"
  echo "   │  │  ├─ on disk = $(( most / 1024 )) KiB, $verdict · exit $code"
  echo "   │  │  ├─ said = $(grep -v '^calls ' "$WORK/err" | grep -iE 'space|error|denied|unable|full' | head -1 | sed "s|$WORK/||g" | cut -c1-140 || true)"
  echo "   │  │  └─ $(grep '^calls ' "$WORK/err" || echo no stats)"
}

echo "   ├─ a cap of 64 MiB, each act attempts 200 MiB"
attempt "dd, big writes" 'dd if=/dev/zero of="$OWN/f" bs=1M count=200'
attempt "dd, small writes" 'dd if=/dev/zero of="$OWN/f" bs=4k count=51200'
attempt "cp, an in-kernel copy" 'cp "$SOURCE" "$OWN/f"'
attempt "cat, a redirect" 'cat "$SOURCE" > "$OWN/f"'
attempt "node, appends" 'node -e "const fs=require(\"fs\");const b=Buffer.alloc(65536);for(let i=0;i<3200;i++)fs.appendFileSync(process.env.OWN+\"/f\",b)"'
attempt "node, a stream (writev)" 'node -e "const s=require(\"fs\").createWriteStream(process.env.OWN+\"/f\");s.on(\"error\",e=>{console.error(e.message);process.exit(1)});const b=Buffer.alloc(65536);for(let i=0;i<3200;i++)s.write(b);s.end()"'
attempt "many small files" 'for i in $(seq 1 100); do head -c 2097152 /dev/zero > "$OWN/$i" || exit 1; done'
attempt "8 writers at once" 'for i in 1 2 3 4 5 6 7 8; do dd if=/dev/zero of="$OWN/$i" bs=1M count=25 & done; wait'
attempt "a detached child" 'setsid dd if=/dev/zero of="$OWN/f" bs=1M count=200 & disown; sleep 0.2'
attempt "fallocate past the end" 'touch "$OWN/f" && fallocate -n -l 200M "$OWN/f"'
attempt "a sparse file" 'truncate -s 200M "$OWN/f"'
command -v python3 > /dev/null && attempt "mmap, after a grow" 'python3 -c "
import mmap,os
f=open(os.environ[\"OWN\"]+\"/f\",\"w+b\"); f.truncate(200<<20); m=mmap.mmap(f.fileno(),200<<20)
for i in range(0,200<<20,4096): m[i]=1"'
command -v python3 > /dev/null && attempt "a file unlinked while open" 'python3 -c "
import os
p=os.environ[\"OWN\"]+\"/f\"; f=open(p,\"wb\",0); os.unlink(p)
n=0
for i in range(200): n+=f.write(bytes(1<<20))
print(n)"'
echo "   │  │"

echo "   │  └─ sound work under the cap must pass"
sound() {
  local name="$1" act="$2" code=0
  rm -rf -- "$OWN"; mkdir -p "$OWN"
  CAPPED_STATS=1 OWN="$OWN" timeout 120 "$WORK/capped" "$CAP" "$OWN" -- bash -c "$act" > "$WORK/out" 2> "$WORK/err" || code=$?
  echo "   │     ├─ $name = $([ $code = 0 ] && echo ok || echo "FAILED, exit $code: $(head -c 200 "$WORK/err" | tr '\n' ' ')") · $(grep '^calls ' "$WORK/err" || true)"
}
sound "write 500 MiB, keep 10" 'for i in $(seq 1 50); do head -c 10485760 /dev/zero > "$OWN/f" || exit 1; done'
sound "temp file, then a move" 'echo "{\"a\":1}" > "$OWN/j" && jq .a "$OWN/j" > "$OWN/t" && mv "$OWN/t" "$OWN/j"'
sound "sed -i" 'echo wave > "$OWN/w" && sed -i s/wave/surf/ "$OWN/w" && grep -q surf "$OWN/w"'
sound "a git repo and a commit" 'cd "$OWN" && git init -q && echo a > a && git add a && git -c user.name=t -c user.email=t@example.com -c core.hooksPath=/dev/null commit -qm t'
command -v python3 > /dev/null && sound "sqlite in wal mode" 'python3 -c "
import sqlite3,os
c=sqlite3.connect(os.environ[\"OWN\"]+\"/d\"); c.execute(\"pragma journal_mode=wal\"); c.execute(\"create table t(a)\")
for i in range(2000): c.execute(\"insert into t values(?)\",(\"x\"*500,))
c.commit()"'
echo "   │"

# cost: the same work, bare and counted
clock() { local b e; b=$(date +%s%N); "$@" > /dev/null 2>&1; e=$(date +%s%N); echo $(( (e - b) / 1000 )); }
BIG=$((4096 * MIB))
echo "   └─ cost, bare against counted"
price() {
  local name="$1" n="$2" act="$3" bare counted
  rm -rf -- "$OWN"; mkdir -p "$OWN"; bare=$(OWN="$OWN" SOURCE="$WORK/source" clock bash -c "$act")
  rm -rf -- "$OWN"; mkdir -p "$OWN"; counted=$(OWN="$OWN" SOURCE="$WORK/source" clock "$WORK/capped" "$BIG" "$OWN" -- bash -c "$act")
  echo "      ├─ $name = $((bare / 1000)) ms against $((counted / 1000)) ms · $(( (counted - bare) * 1000 / n )) ns per write"
}
echo "      ├─ load = $(cut -d' ' -f1-3 /proc/loadavg) on $(nproc) cores"
starts() { local prefix=("$@"); for _ in $(seq 50); do "${prefix[@]}" /bin/true; done; }
bare=$(clock starts env); counted=$(clock starts "$WORK/capped" "$BIG" "$OWN" --)
echo "      ├─ one start, over 50 = $((bare / 50)) us against $((counted / 50)) us"
export CAPPED_NO_SYNC=1
price "100k writes of 4 KiB to a file, no sync wake" 100000 'dd if=/dev/zero of="$OWN/f" bs=4k count=100000'
unset CAPPED_NO_SYNC
price "100k writes of 4 KiB to a file" 100000 'dd if=/dev/zero of="$OWN/f" bs=4k count=100000'
price "100k writes of 4 KiB to a pipe" 100000 'dd if=/dev/zero bs=4k count=100000 | cat > /dev/null'
price "200 writes of 1 MiB" 200 'dd if=/dev/zero of="$OWN/f" bs=1M count=200'
price "a git clone of this repo's last commit" 1 "git clone -q --depth 1 'file://$REPO_ROOT' \"\$OWN/c\""
paced() {
  local name="$1" act="$2" took cpu before after hz
  rm -rf -- "$OWN"; mkdir -p "$OWN"; hz=$(getconf CLK_TCK)
  before=$(awk '{print $16 + $17}' /proc/$$/stat)
  took=$(CAPPED_RATE=$((50 * MIB)) OWN="$OWN" clock "$WORK/capped" "$BIG" "$OWN" -- bash -c "$act")
  after=$(awk '{print $16 + $17}' /proc/$$/stat)
  cpu=$(( (after - before) * 1000 / hz ))
  echo "      ├─ rate of 50 MiB/s, $name = $(( 100 * 1000000 / took )) MiB/s over $((took / 1000)) ms · cpu $cpu ms in all"
}
paced "100 MiB in 1 MiB writes" 'dd if=/dev/zero of="$OWN/f" bs=1M count=100'
paced "100 MiB in 64 KiB writes" 'dd if=/dev/zero of="$OWN/f" bs=64k count=1600'
paced "100 MiB over 4 writers" 'for i in 1 2 3 4; do dd if=/dev/zero of="$OWN/$i" bs=1M count=25 & done; wait'
echo "      └─ done"
