/* the probe behind mech.signal.probe.sh.
 *   pty <n> -- <command>   run it on a terminal of its own, press ctrl-c after 1 s, n times 300 ms apart; say what came of it
 *   gate plain -- <command>    a watcher with no word on signals: what a naive gate would be
 *   gate outlives -- <command> one that outlives them: the run's first process gets up to 5 s to end by its own trap, then all of
 *                              its group is ended
 */
#define _GNU_SOURCE
#include <errno.h>
#include <pty.h>
#include <poll.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/signalfd.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

static long now_ms(void) {
  struct timespec t;
  clock_gettime(CLOCK_MONOTONIC, &t);
  return t.tv_sec * 1000 + t.tv_nsec / 1000000;
}

static int pty_mode(int presses, char **command) {
  int master;
  pid_t pid = forkpty(&master, NULL, NULL, NULL);
  if (pid == 0) {
    /* a person's shell: it leads the terminal, gives the command a group of its own in front, and stays once that is gone */
    signal(SIGTTOU, SIG_IGN);
    pid_t job = fork();
    if (job == 0) {
      setpgid(0, 0);
      tcsetpgrp(0, getpid());
      signal(SIGTTOU, SIG_DFL);
      execvp(command[0], command);
      _exit(127);
    }
    setpgid(job, job);
    int how = 0;
    waitpid(job, &how, 0);
    tcsetpgrp(0, getpid());
    printf("the prompt is back: %s %d\n", WIFSIGNALED(how) ? "signal" : "exit", WIFSIGNALED(how) ? WTERMSIG(how) : WEXITSTATUS(how));
    fflush(stdout);
    sleep(7);
    _exit(0);
  }
  long began = now_ms(), pressed = 0, next = began + 1000;
  char text[8192];
  size_t size = 0;
  int status = 0, ended = 0, alive[2] = {-1, -1};
  long told = 0;
  while (now_ms() - began < 12000) {
    struct pollfd ear = {master, POLLIN, 0};
    if (poll(&ear, 1, 20) > 0) {
      ssize_t n = read(master, text + size, sizeof text - 1 - size);
      if (n > 0) {
        size += (size_t)n;
        text[size] = 0;
        if (pressed && !told && strstr(text, "prompt is back")) told = now_ms() - pressed;
      }
      if (n < 0 && ended) break;
    } else if (ended) break;
    if (presses > 0 && now_ms() >= next) {
      if (!pressed) pressed = now_ms();
      if (write(master, "\x03", 1) < 0) break;
      presses--;
      next += 300;
    }
    /* who of the skill's is alive, 300 ms and 6 s after the key */
    for (int n = 0; pressed && n < 2; n++) {
      if (alive[n] >= 0 || now_ms() - pressed < (n ? 6000 : 300)) continue;
      FILE *f = popen(getenv("COUNT"), "r");
      if (!f || fscanf(f, "%d", &alive[n]) != 1) alive[n] = 0;
      if (f) pclose(f);
    }
    if (!ended && waitpid(pid, &status, WNOHANG) == pid) ended = 1;
  }
  printf("prompt back %ld ms after ctrl-c · alive at 300 ms: %d, at 6 s: %d", told, alive[0], alive[1]);
  text[size] = 0;
  printf(" · on the terminal:");
  for (char *line = strtok(text, "\r\n"); line; line = strtok(NULL, "\r\n")) printf(" [%s]", line);
  printf("\n");
  return 0;
}

/* `gate heeds`: as `outlives`, and a signal its caller ignores is ignored here too. bun gives each child the default for every
 * signal, so the choice is read from the caller itself */
static int heeds = 0;

static unsigned long ignored_by_caller(void) {
  char path[64], line[256];
  unsigned long mask = 0;
  snprintf(path, sizeof path, "/proc/%d/status", getppid());
  FILE *f = fopen(path, "r");
  while (f && fgets(line, sizeof line, f))
    if (sscanf(line, "SigIgn: %lx", &mask) == 1) break;
  if (f) fclose(f);
  return mask;
}

static int gate_mode(int outlives, char **command) {
  sigset_t ours, before;
  sigemptyset(&ours);
  int asks[] = {SIGINT, SIGTERM, SIGHUP};
  unsigned long ignored = heeds ? ignored_by_caller() : 0;
  for (int n = 0; n < 3; n++) {
    if (ignored >> (asks[n] - 1) & 1) signal(asks[n], SIG_IGN);
    else sigaddset(&ours, asks[n]);
  }
  sigaddset(&ours, SIGCHLD);
  int ear = -1;
  if (outlives) {
    sigprocmask(SIG_BLOCK, &ours, &before);
    ear = signalfd(-1, &ours, SFD_CLOEXEC);
    prctl(PR_SET_CHILD_SUBREAPER, 1);
  }
  pid_t pid = fork();
  if (pid == 0) {
    if (outlives) sigprocmask(SIG_SETMASK, &before, NULL);
    execvp(command[0], command);
    _exit(127);
  }
  int status = 0;
  if (!outlives) {
    waitpid(pid, &status, 0);
    return WIFSIGNALED(status) ? 128 + WTERMSIG(status) : WEXITSTATUS(status);
  }
  long until = 0;
  for (;;) {
    struct pollfd p = {ear, POLLIN, 0};
    int wait = until ? (int)(until - now_ms()) : -1;
    if (until && wait <= 0) break;
    if (poll(&p, 1, wait) > 0) {
      struct signalfd_siginfo said;
      if (read(ear, &said, sizeof said) != sizeof said) continue;
      if (said.ssi_signo != SIGCHLD && !until) {
        until = now_ms() + 5000;
        /* a terminal tells the whole group; one that was sent to us alone is passed on */
        if (said.ssi_code != SI_KERNEL) kill(pid, (int)said.ssi_signo);
      }
      if (waitpid(pid, &status, WNOHANG) == pid) break;
    }
  }
  /* stands in for cgroup.kill: each child left behind is ours by now */
  char path[64];
  snprintf(path, sizeof path, "/proc/self/task/%d/children", getpid());
  for (int round = 0; round < 50; round++) {
    FILE *f = fopen(path, "r");
    int child, any = 0;
    while (f && fscanf(f, "%d", &child) == 1) any = 1, kill(child, SIGKILL);
    if (f) fclose(f);
    while (waitpid(-1, NULL, WNOHANG) > 0) {}
    if (!any) break;
    usleep(2000);
  }
  return WIFSIGNALED(status) ? 128 + WTERMSIG(status) : WEXITSTATUS(status);
}

int main(int argc, char **argv) {
  int at = 1;
  while (at < argc && strcmp(argv[at], "--")) at++;
  if (argc < 4 || at + 1 >= argc) return 2;
  if (!strcmp(argv[1], "pty")) return pty_mode(atoi(argv[2]), argv + at + 1);
  heeds = !strcmp(argv[2], "heeds");
  return gate_mode(heeds || !strcmp(argv[2], "outlives"), argv + at + 1);
}
