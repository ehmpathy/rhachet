/*
 * .what = three small programs that prove how a run's gate lives: its run file, a hook's run, a call from inside a disk fence
 * .why  = each is a seam where two processes share one file, or one relies on the other to be there
 * .note = probe code. it caps naught but time, and writes no ledger, strike, or marker
 *
 * usage: life race <runs-dir> <ms> <named|unnamed>
 *        life join <node> <name> <wall-ms> <rule-pid> <go-fifo> <verdict-fd> <record-file>    (the rule's exit code on stdin)
 *        life place <dir> <width> <held-ms> <wait-ms>
 *        life outer <node> <sock> <own-dir> -- cmd args...
 *        life inner <sock> <name> <wall-ms> -- cmd args...
 */
#define _GNU_SOURCE
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <linux/landlock.h>
#include <poll.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/file.h>
#include <sys/mman.h>
#include <sys/prctl.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/syscall.h>
#include <sys/timerfd.h>
#include <sys/un.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

static int64_t now_ms(void) {
  struct timespec t;
  clock_gettime(CLOCK_MONOTONIC, &t);
  return t.tv_sec * 1000 + t.tv_nsec / 1000000;
}

static int put(const char *dir, const char *file, const char *text) {
  char path[4400];
  snprintf(path, sizeof path, "%s/%s", dir, file);
  int fd = open(path, O_WRONLY | O_CLOEXEC);
  if (fd < 0) return -1;
  int bad = write(fd, text, strlen(text)) < 0;
  close(fd);
  return bad ? -1 : 0;
}

static int timer(int64_t ms) {
  int fd = timerfd_create(CLOCK_MONOTONIC, TFD_CLOEXEC);
  struct itimerspec at = {.it_value = {ms / 1000, (ms % 1000) * 1000000}};
  timerfd_settime(fd, 0, &at, NULL);
  return fd;
}

/* one life of a run file, by either protocol. each run writes one line, then ends in order */
static void one_life(const char *dir, int named, long n) {
  char path[4400], self[64];
  snprintf(path, sizeof path, "%s/%d.%ld", dir, getpid(), n);
  int fd;
  if (named) {
    /* the file has its name before its lock, and drops its lock before its name */
    fd = open(path, O_CREAT | O_EXCL | O_RDWR | O_CLOEXEC, 0600);
    if (fd < 0) return;
    if (write(fd, "x\n", 2) < 0) return;
    flock(fd, LOCK_EX);
    close(fd);
    unlink(path);
    return;
  }
  /* the file has no name until it is locked and whole, and loses its name before its lock */
  fd = open(dir, O_TMPFILE | O_RDWR | O_CLOEXEC, 0600);
  if (fd < 0) { perror("O_TMPFILE"); _exit(1); }
  flock(fd, LOCK_EX);
  if (write(fd, "x\n", 2) < 0) return;
  snprintf(self, sizeof self, "/proc/self/fd/%d", fd);
  if (linkat(AT_FDCWD, self, AT_FDCWD, path, AT_SYMLINK_FOLLOW)) { perror("linkat"); _exit(1); }
  unlink(path);
  close(fd);
}

/* look at each run file as a peer gate does: a lock that can be had, on a file that still has a name, says its gate died */
static void look(const char *dir, long *seen, long *dead) {
  DIR *d = opendir(dir);
  struct dirent *e;
  struct stat st;
  while (d && (e = readdir(d))) {
    if (e->d_name[0] == '.') continue;
    int fd = openat(dirfd(d), e->d_name, O_RDONLY | O_CLOEXEC);
    if (fd < 0) continue;
    (*seen)++;
    if (!flock(fd, LOCK_EX | LOCK_NB) && !fstat(fd, &st) && st.st_nlink) (*dead)++;
    close(fd);
  }
  if (d) closedir(d);
}

static int race(const char *dir, int64_t ms, int named) {
  long *tally = mmap(NULL, 4096, PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
  int64_t until = now_ms() + ms;
  for (int i = 0; i < 6; i++)
    if (!fork()) {
      long n = 0;
      while (now_ms() < until) one_life(dir, named, n++);
      __atomic_fetch_add(&tally[0], n, __ATOMIC_SEQ_CST);
      _exit(0);
    }
  for (int i = 0; i < 4; i++)
    if (!fork()) {
      long seen = 0, dead = 0;
      while (now_ms() < until) look(dir, &seen, &dead);
      __atomic_fetch_add(&tally[1], seen, __ATOMIC_SEQ_CST);
      __atomic_fetch_add(&tally[2], dead, __ATOMIC_SEQ_CST);
      _exit(0);
    }
  while (wait(NULL) > 0) {}
  printf("%ld runs, %ld looks that met one alive, %ld read as dead\n", tally[0], tally[1], tally[2]);
  return 0;
}

/* wait on a run that is no child of ours: its end, its wall, its caller */
static const char *watch(const char *run, int pid_fd, int64_t wall, int caller_fd) {
  struct pollfd on[] = {{pid_fd, POLLIN, 0}, {timer(wall), POLLIN, 0}, {caller_fd, POLLIN, 0}};
  while (poll(on, 3, -1) < 0 && errno == EINTR) {}
  const char *key = on[2].revents ? "caller.dead" : on[1].revents ? "time.wall" : "ran";
  if (strcmp(key, "ran")) put(run, "cgroup.kill", "1");
  return key;
}

static int make_node(const char *node, const char *name, char *run, size_t size, pid_t pid) {
  char text[64];
  snprintf(run, size, "%s/%s", node, name);
  if (mkdir(run, 0755)) return -1;
  snprintf(text, sizeof text, "%d", pid);
  return put(run, "cgroup.procs", text);
}

/*
 * a hook's gate: a child of the dispatcher, with the rule a child of the dispatcher too, blocked until `go`.
 * it says two words on the verdict pipe: `go`, before the rule can start; then how the run ended. only a parent can read an
 * exit code, so where the rule ended by itself the dispatcher sends that code back, on stdin, and then the record is whole
 */
static int join(char **a) {
  char run[4200];
  pid_t rule = atoi(a[3]);
  int verdict = atoi(a[5]);
  fcntl(verdict, F_SETFD, FD_CLOEXEC);
  int caller_fd = syscall(SYS_pidfd_open, getppid(), 0);
  int rule_fd = syscall(SYS_pidfd_open, rule, 0);
  if (rule_fd < 0 || make_node(a[0], a[1], run, sizeof run, rule)) return perror("join"), 1;
  int go = open(a[4], O_WRONLY | O_CLOEXEC);
  dprintf(verdict, "go\n");
  if (write(go, "go\n", 3) < 0) return 1;
  close(go);
  const char *key = watch(run, rule_fd, atoll(a[2]), caller_fd);
  char code[16] = "none";
  if (!strcmp(key, "ran")) {
    dprintf(verdict, "ended\n");
    struct pollfd on[] = {{0, POLLIN, 0}, {caller_fd, POLLIN, 0}};
    while (poll(on, 2, -1) < 0 && errno == EINTR) {}
    ssize_t n = on[0].revents & POLLIN ? read(0, code, sizeof code - 1) : 0;
    code[n > 0 ? n - 1 : 0] = 0;
  } else {
    dprintf(verdict, "cancelled %s\n", key);
  }
  int fd = open(a[6], O_CREAT | O_WRONLY | O_CLOEXEC, 0600);
  dprintf(fd, "%s, exit %s\n", key, code);
  close(fd);
  for (int i = 0; i < 200 && rmdir(run); i++) usleep(500);
  return 0;
}

/*
 * a place in a width, waited for on all of them at once: one small child per place sleeps on that place's lock. a lock
 * belongs to the open file, which the child shares with us, so what a child gets is ours, and stays ours once it ends.
 * no watch and no timer: the first form of this used inotify, and a busy user has no instance of that left (128 per user)
 */
static int place(char **a) {
  int width = atoi(a[1]), at[64], got = -1;
  int64_t stay = atoll(a[2]), from = now_ms(), until = from + atoll(a[3]);
  char path[4400];
  for (int i = 0; i < width; i++) {
    snprintf(path, sizeof path, "%s/%d", a[0], i);
    at[i] = open(path, O_CREAT | O_RDWR | O_CLOEXEC, 0600);
  }
  for (int i = 0; i < width && got < 0; i++)
    if (!flock(at[i], LOCK_EX | LOCK_NB)) got = i;
  if (got < 0 && until > from) {
    pid_t waits[64];
    int word[2], i;
    if (pipe2(word, O_CLOEXEC)) return 1;
    for (i = 0; i < width; i++)
      if (!(waits[i] = fork())) {
        prctl(PR_SET_PDEATHSIG, SIGKILL);
        if (!flock(at[i], LOCK_EX) && write(word[1], &i, sizeof i) < 0) _exit(1);
        _exit(0);
      }
    struct pollfd on = {word[0], POLLIN, 0};
    if (poll(&on, 1, until - from) > 0 && read(word[0], &i, sizeof i) == sizeof i) got = i;
    for (i = 0; i < width; i++) kill(waits[i], SIGKILL);
    while (wait(NULL) > 0) {}
    /* a peer place may have come free in the same instant: it goes back */
    for (i = 0; i < width; i++) if (i != got) flock(at[i], LOCK_UN);
  }
  if (got < 0) return printf("no place after %ld ms\n", now_ms() - from), 2;
  printf("place %d after %ld ms\n", got, now_ms() - from);
  fflush(stdout);
  usleep(stay * 1000);
  return 0;
}

static int fence(const char *own) {
  struct landlock_ruleset_attr set = {.handled_access_fs =
      LANDLOCK_ACCESS_FS_WRITE_FILE | LANDLOCK_ACCESS_FS_MAKE_REG | LANDLOCK_ACCESS_FS_MAKE_DIR |
      LANDLOCK_ACCESS_FS_REMOVE_FILE | LANDLOCK_ACCESS_FS_REMOVE_DIR | LANDLOCK_ACCESS_FS_MAKE_SOCK};
  int fd = syscall(SYS_landlock_create_ruleset, &set, sizeof set, 0);
  if (fd < 0) return -1;
  const char *open_to[] = {own, "/dev"};
  for (int i = 0; i < 2; i++) {
    struct landlock_path_beneath_attr rule = {.allowed_access = set.handled_access_fs,
                                              .parent_fd = open(open_to[i], O_PATH | O_CLOEXEC)};
    if (syscall(SYS_landlock_add_rule, fd, LANDLOCK_RULE_PATH_BENEATH, &rule, 0)) return -1;
  }
  prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0);
  return syscall(SYS_landlock_restrict_self, fd, 0);
}

/* what a fenced caller asks of the gate outside its fence */
struct ask {
  char name[128];
  int64_t wall;
};

/* a call's gate, whose run is fenced: it listens for the calls made inside, and gives each a gate of its own */
static int outer(char **a) {
  char run[4200];
  struct sockaddr_un at = {.sun_family = AF_UNIX};
  snprintf(at.sun_path, sizeof at.sun_path, "%s", a[1]);
  int door = socket(AF_UNIX, SOCK_SEQPACKET | SOCK_CLOEXEC, 0);
  if (bind(door, (void *)&at, sizeof at) || listen(door, 16)) return perror("bind"), 1;
  int pause_fd[2];
  if (pipe2(pause_fd, O_CLOEXEC)) return 1;
  pid_t child = fork();
  if (!child) {
    char c;
    close(pause_fd[1]);
    if (read(pause_fd[0], &c, 1) < 0) _exit(125);
    if (fence(a[2])) { perror("landlock"); _exit(125); }
    execvp(a[4], a + 4);
    _exit(127);
  }
  if (make_node(a[0], "caller", run, sizeof run, child)) return perror("caller"), 1;
  close(pause_fd[1]);
  int child_fd = syscall(SYS_pidfd_open, child, 0), status = 0;
  struct pollfd on[] = {{child_fd, POLLIN, 0}, {door, POLLIN, 0}};
  while (poll(on, 2, -1) > 0 || errno == EINTR) {
    if (on[0].revents) break;
    if (!(on[1].revents & POLLIN)) continue;
    int line = accept4(door, NULL, NULL, SOCK_CLOEXEC);
    if (fork()) { close(line); continue; }
    /* the kernel says who asks: the pid of the message, never one the caller wrote */
    int yes = 1;
    setsockopt(line, SOL_SOCKET, SO_PASSCRED, &yes, sizeof yes);
    if (write(line, "ready", 5) < 0) _exit(1);
    struct ask q;
    char box[CMSG_SPACE(sizeof(struct ucred))], node[4400];
    struct iovec io = {&q, sizeof q};
    struct msghdr m = {.msg_iov = &io, .msg_iovlen = 1, .msg_control = box, .msg_controllen = sizeof box};
    if (recvmsg(line, &m, 0) != sizeof q || !CMSG_FIRSTHDR(&m)) _exit(1);
    struct ucred who;
    memcpy(&who, CMSG_DATA(CMSG_FIRSTHDR(&m)), sizeof who);
    int who_fd = syscall(SYS_pidfd_open, who.pid, 0);
    if (make_node(a[0], q.name, node, sizeof node, who.pid)) { if (write(line, "refused", 7) < 0) {} _exit(0); }
    if (write(line, "go", 2) < 0) _exit(1);
    const char *key = watch(node, who_fd, q.wall, child_fd);
    if (write(line, key, strlen(key)) < 0) {}
    for (int i = 0; i < 200 && rmdir(node); i++) usleep(500);
    _exit(0);
  }
  waitpid(child, &status, 0);
  while (wait(NULL) > 0) {}
  unlink(a[1]);
  for (int i = 0; i < 200 && rmdir(run); i++) usleep(500);
  return WIFEXITED(status) ? WEXITSTATUS(status) : 128 + WTERMSIG(status);
}

/* the gate of a call made inside a fence: it can make no node, so it asks the one outside */
static int inner(char **a) {
  struct sockaddr_un at = {.sun_family = AF_UNIX};
  snprintf(at.sun_path, sizeof at.sun_path, "%s", a[0]);
  int line = socket(AF_UNIX, SOCK_SEQPACKET | SOCK_CLOEXEC, 0);
  if (connect(line, (void *)&at, sizeof at)) return perror("inner: connect"), 1;
  char word[64] = {0};
  if (read(line, word, sizeof word) < 0) return 1;
  pid_t child = fork();
  if (!child) {
    struct ask q = {.wall = atoll(a[2])};
    snprintf(q.name, sizeof q.name, "%s", a[1]);
    if (send(line, &q, sizeof q, 0) < 0) _exit(1);
    char reply[64] = {0};
    if (read(line, reply, sizeof reply) <= 0 || strcmp(reply, "go")) _exit(2);
    execvp(a[4], a + 4);
    _exit(127);
  }
  int status = 0;
  waitpid(child, &status, 0);
  memset(word, 0, sizeof word);
  ssize_t n = read(line, word, sizeof word);
  fprintf(stderr, "verdict %s, ", n > 0 ? word : "none");
  if (n > 0 && !strcmp(word, "time.wall")) return 124;
  return WIFEXITED(status) ? WEXITSTATUS(status) : 128 + WTERMSIG(status);
}

int main(int argc, char **argv) {
  if (argc < 5) return 2;
  if (!strcmp(argv[1], "race")) return race(argv[2], atoll(argv[3]), !strcmp(argv[4], "named"));
  if (!strcmp(argv[1], "join") && argc == 9) return join(argv + 2);
  if (!strcmp(argv[1], "place") && argc == 6) return place(argv + 2);
  if (!strcmp(argv[1], "outer") && argc > 6) return outer(argv + 2);
  if (!strcmp(argv[1], "inner") && argc > 6) return inner(argv + 2);
  return 2;
}
