/*
 * .what = a first cut of the run gate: start a command inside its own cgroup, watch it by kernel events, end it at a breach
 * .why  = the blueprint must know what such a gate costs per run, and how fast it ends one
 * .note = probe code. it caps and reports; it writes no ledger, strike, or marker
 *
 * usage: gate <parent-node> <run-name> <wall-ms> <cpu-ms> <ram-bytes> <pids> <lock-dir|-> <width> -- cmd args...
 *        gate <the same eight> join <invoker-pid>
 *        each cap is 0 for none. the verdict goes to fd 3, one line
 */
#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <linux/sched.h>
#include <poll.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/file.h>
#include <sys/stat.h>
#include <sys/syscall.h>
#include <sys/timerfd.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

static char run[4096], own[4200];

static void put(const char *dir, const char *file, const char *text) {
  char path[4400];
  snprintf(path, sizeof path, "%s/%s", dir, file);
  int fd = open(path, O_WRONLY | O_CLOEXEC);
  if (fd < 0) return;
  if (write(fd, text, strlen(text)) < 0) dprintf(2, "gate: %s: %s\n", path, strerror(errno));
  close(fd);
}

static int64_t field(const char *dir, const char *file, const char *key) {
  char path[4400], text[4096];
  snprintf(path, sizeof path, "%s/%s", dir, file);
  int fd = open(path, O_RDONLY | O_CLOEXEC);
  if (fd < 0) return -1;
  ssize_t n = read(fd, text, sizeof text - 1);
  close(fd);
  if (n <= 0) return -1;
  text[n] = 0;
  if (!key) return atoll(text);
  size_t len = strlen(key);
  for (char *line = text; line; line = strchr(line, '\n') ? strchr(line, '\n') + 1 : NULL)
    if (!strncmp(line, key, len) && line[len] == ' ') return atoll(line + len + 1);
  return -1;
}

static int watch_file(const char *dir, const char *file) {
  char path[4400], text[512];
  snprintf(path, sizeof path, "%s/%s", dir, file);
  int fd = open(path, O_RDONLY | O_CLOEXEC);
  if (fd >= 0 && read(fd, text, sizeof text) < 0) return -1;
  return fd;
}

static int timer(int64_t ms) {
  int fd = timerfd_create(CLOCK_MONOTONIC, TFD_CLOEXEC);
  struct itimerspec at = {.it_value = {ms / 1000, (ms % 1000) * 1000000}};
  timerfd_settime(fd, 0, &at, NULL);
  return fd;
}

static int take_place(const char *dir, int width) {
  char path[4400];
  for (int i = 0; i < width; i++) {
    snprintf(path, sizeof path, "%s/%d.lock", dir, i);
    int fd = open(path, O_CREAT | O_RDWR | O_CLOEXEC, 0600);
    if (fd >= 0 && !flock(fd, LOCK_EX | LOCK_NB)) return fd;
    if (fd >= 0) close(fd);
  }
  return -1;
}

static double now(void) {
  struct timespec t;
  clock_gettime(CLOCK_REALTIME, &t);
  return t.tv_sec + t.tv_nsec / 1e9;
}

int main(int argc, char **argv) {
  if (argc < 11) return 2;
  int64_t wall = atoll(argv[3]), cpu = atoll(argv[4]), ram = atoll(argv[5]), pids = atoll(argv[6]);
  char text[64];
  pid_t parent = getppid();
  int parent_fd = syscall(SYS_pidfd_open, parent, 0);

  /* the 16 marker paths a start must check */
  char marker[256];
  for (int i = 0; i < 16; i++) {
    snprintf(marker, sizeof marker, "/run/rhachet.absent/quarantine/repo=ehmpathy/role=mechanic/skill=x/%d.json", i);
    if (!access(marker, F_OK)) return 2;
  }

  if (strcmp(argv[7], "-") && take_place(argv[7], atoi(argv[8])) < 0) {
    dprintf(3, "refused proc.width\n");
    return 2;
  }

  /* the run's node, and a leaf for its own processes: a callee's node sits beside that leaf */
  snprintf(run, sizeof run, "%s/%s", argv[1], argv[2]);
  snprintf(own, sizeof own, "%s/own", run);
  if (mkdir(run, 0755)) return perror(run), 1;
  put(run, "cgroup.subtree_control", "+cpu +memory +pids");
  if (mkdir(own, 0755)) return perror(own), 1;
  if (ram) snprintf(text, sizeof text, "%ld", ram), put(own, "memory.max", text), put(own, "memory.swap.max", "0"), put(own, "memory.oom.group", "1");
  if (pids) snprintf(text, sizeof text, "%ld", pids), put(own, "pids.max", text);

  /* join: the caller itself enters the node, and a copy of the gate stays outside to watch it.
   * a hook's rule runs in a subshell that sources its file, so no second bash starts */
  int child_fd = -1, joined = !strcmp(argv[9], "join");
  pid_t child = 0;
  if (joined) {
    child = parent;
    child_fd = parent_fd;
    parent_fd = syscall(SYS_pidfd_open, atoi(argv[10]), 0);
    pid_t watcher = fork();
    if (watcher < 0) return perror("fork"), 1;
    if (watcher) {
      snprintf(text, sizeof text, "%d", child);
      put(own, "cgroup.procs", text);
      _exit(0);
    }
    setsid();
    for (int fd = 0; fd < 3; fd++) close(fd);
  }
  if (!joined) {
    int node_fd = open(own, O_RDONLY | O_DIRECTORY | O_CLOEXEC);
    struct clone_args how = {
        .flags = CLONE_INTO_CGROUP | CLONE_PIDFD,
        .pidfd = (uintptr_t)&child_fd,
        .exit_signal = SIGCHLD,
        .cgroup = node_fd,
    };
    child = syscall(SYS_clone3, &how, sizeof how);
    if (child < 0) return perror("clone3"), 1;
    if (!child) {
      close(3);
      execvp(argv[10], argv + 10);
      perror(argv[10]);
      _exit(127);
    }
  }

  struct pollfd on[] = {
      {child_fd, POLLIN, 0},
      {parent_fd, POLLIN, 0},
      {pids ? watch_file(own, "pids.events") : -1, POLLPRI, 0},
      {ram ? watch_file(own, "memory.events") : -1, POLLPRI, 0},
      {wall ? timer(wall) : -1, POLLIN, 0},
      {cpu ? timer(cpu) : -1, POLLIN, 0},
  };
  const char *key = NULL;
  int status = 0, ended = 0;
  double breach_at = 0;
  while (!key && !ended) {
    if (poll(on, 6, -1) < 0 && errno == EINTR) continue;
    if (on[2].revents && field(own, "pids.events", "max") > 0) key = "proc.depth";
    if (on[3].revents && field(own, "memory.events", "oom_kill") > 0) key = "iron.ram.size";
    if (on[4].revents & POLLIN) key = "time.wall";
    if (on[5].revents & POLLIN) {
      int64_t left = cpu - field(own, "cpu.stat", "usage_usec") / 1000;
      if (left < 0) key = "time.cpu";
      close(on[5].fd);
      on[5].fd = timer(left > 0 ? left : 1);
    }
    if (on[1].revents & POLLIN) key = "parent.dead";
    if (on[0].revents & POLLIN) ended = 1;
    if (!on[2].revents && on[2].fd >= 0 && !key) (void)field(own, "pids.events", "max");
  }
  breach_at = now();

  /* a breach that ended the run by itself is still judged */
  if (!key && ram && field(own, "memory.events", "oom_kill") > 0) key = "iron.ram.size";
  if (!key && pids && field(own, "pids.events", "max") > 0) key = "proc.depth";
  if (key) put(run, "cgroup.kill", "1");
  if (!joined) waitpid(child, &status, 0);
  if (!key && field(run, "cgroup.events", "populated") > 0) key = "orphan", put(run, "cgroup.kill", "1");
  int events = open(run, O_RDONLY | O_DIRECTORY | O_CLOEXEC);
  int populated = openat(events, "cgroup.events", O_RDONLY | O_CLOEXEC);
  struct pollfd empty = {populated, POLLPRI, 0};
  while (field(run, "cgroup.events", "populated") > 0) {
    char scrap[256];
    if (pread(populated, scrap, sizeof scrap, 0) < 0) break;
    if (field(run, "cgroup.events", "populated") > 0) poll(&empty, 1, 20);
  }
  double done_at = now();
  int64_t used = field(own, "cpu.stat", "usage_usec"), peak = field(own, "memory.peak", NULL), deep = field(own, "pids.peak", NULL);
  int gone = !rmdir(own) && !rmdir(run);
  dprintf(3, "%s cpu_us=%ld ram=%ld depth=%ld breach_at=%.6f done_at=%.6f removed=%d\n", key ? key : "ran", used, peak, deep, breach_at, done_at, gone);
  if (key) return strcmp(key, "orphan") ? 124 : WEXITSTATUS(status);
  if (WIFSIGNALED(status)) return 128 + WTERMSIG(status);
  return WEXITSTATUS(status);
}
