/* the probe behind mech.pause.probe.sh.
 *   pty -- <command>              run it on a terminal of its own as a shell's job: ctrl-z after 1 s, `fg` 3 s later; say what came of it
 *   gate counts <ms> -- <command> a watcher with a wall, which ctrl-z stops as it does the rest, and whose clock goes on
 *   gate pauses <ms> -- <command> one that ctrl-z doesn't stop: it stops its clock from that key until the group goes on
 */
#define _GNU_SOURCE
#include <poll.h>
#include <pty.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/signalfd.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

static long now_ms(void) {
  struct timespec t;
  clock_gettime(CLOCK_MONOTONIC, &t);
  return t.tv_sec * 1000 + t.tv_nsec / 1000000;
}

static int pty_mode(char **command) {
  int master;
  pid_t shell = forkpty(&master, NULL, NULL, NULL);
  if (shell == 0) {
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
    waitpid(job, &how, WUNTRACED);
    if (WIFSTOPPED(how)) {
      tcsetpgrp(0, getpid());
      printf("stopped, the prompt is back\n");
      fflush(stdout);
      sleep(3);
      tcsetpgrp(0, job);
      kill(-job, SIGCONT);
      waitpid(job, &how, 0);
    }
    printf("over: %s %d\n", WIFSIGNALED(how) ? "signal" : "exit", WIFSIGNALED(how) ? WTERMSIG(how) : WEXITSTATUS(how));
    fflush(stdout);
    _exit(0);
  }
  long began = now_ms();
  int pressed = 0, size = 0;
  char text[4096];
  while (now_ms() - began < 15000) {
    struct pollfd ear = {master, POLLIN, 0};
    if (poll(&ear, 1, 20) > 0) {
      ssize_t n = read(master, text + size, sizeof text - 1 - (size_t)size);
      if (n <= 0) break;
      size += (int)n;
    }
    if (!pressed && now_ms() - began > 1000) pressed = write(master, "\x1a", 1) == 1;
  }
  text[size] = 0;
  printf("on the terminal:");
  for (char *line = strtok(text, "\r\n"); line; line = strtok(NULL, "\r\n")) printf(" [%s]", line);
  printf("\n");
  waitpid(shell, NULL, 0);
  return 0;
}

static int gate_mode(int pauses, long wall, char **command) {
  sigset_t ours, before;
  sigemptyset(&ours);
  sigaddset(&ours, SIGCHLD);
  if (pauses) {
    sigaddset(&ours, SIGTSTP);
    sigaddset(&ours, SIGCONT);
  }
  sigprocmask(SIG_BLOCK, &ours, &before);
  int ear = signalfd(-1, &ours, SFD_CLOEXEC);
  pid_t pid = fork();
  if (pid == 0) {
    sigprocmask(SIG_SETMASK, &before, NULL);
    execvp(command[0], command);
    _exit(127);
  }
  long until = now_ms() + wall, paused = 0;
  int status = 0;
  for (;;) {
    struct pollfd p = {ear, POLLIN, 0};
    long left = until - now_ms();
    int woke = poll(&p, 1, paused ? -1 : left > 0 ? (int)left : 0);
    if (woke > 0) {
      struct signalfd_siginfo said;
      if (read(ear, &said, sizeof said) != sizeof said) continue;
      if (said.ssi_signo == SIGTSTP && !paused) paused = now_ms();
      if (said.ssi_signo == SIGCONT && paused) until += now_ms() - paused, paused = 0;
      if (waitpid(pid, &status, WNOHANG) == pid) return WEXITSTATUS(status);
      continue;
    }
    if (paused || until > now_ms()) continue;
    kill(pid, SIGKILL);
    waitpid(pid, &status, 0);
    return 124;
  }
}

int main(int argc, char **argv) {
  int at = 1;
  while (at < argc && strcmp(argv[at], "--")) at++;
  if (argc < 4 || at + 1 >= argc) return 2;
  if (!strcmp(argv[1], "pty")) return pty_mode(argv + at + 1);
  return gate_mode(!strcmp(argv[2], "pauses"), atol(argv[3]), argv + at + 1);
}
