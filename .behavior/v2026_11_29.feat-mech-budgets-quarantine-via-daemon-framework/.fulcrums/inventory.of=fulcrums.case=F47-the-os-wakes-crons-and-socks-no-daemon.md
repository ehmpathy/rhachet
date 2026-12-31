# F47 — the os wakes crons and socks; no daemon

- **fork**: who wakes a cron's tick and accepts a tree sock's connection. (a) one rhachet supervisor
  per git common dir, long-lived, which owns every timer and listener (F9); (b) the os: a timer unit
  per cron, a socket unit per tree sock (systemd `--user` on linux, launchd on mac), each wake one
  short `rhx` run; every fact the supervisor kept in memory (strikes, rate window, ledger, the one run
  at a time) moves to disk under a file lock
- **taken**: (b). no process of rhachet lives just to wait (`[i011]`), so none can crash, leak, or need a
  restart. a tree's socket stays bound with no clone live, which dissolves F46. ~~a clone's copy of a
  sock is bound by the clone's own process, which lives anyway~~ — superseded in part by F121: the os binds the
  one socket of a stream for clones too, and no clone listens
- **cost**: ubuntu only (F53); a box with no user manager (a container, ci) skips its crons and socks and names
  the fix, exit 0 (`a003`), a clone's sock too (F121); user units need linger on linux; a deleted worktree's units must be
  reaped; one cold `rhx` start per wake, so the sock and cron entrypoints ride the bun fast path
- **rework**: dirty — the yield, the cron catalog, cases 14 and 15, and the daemon constraints were
  built on (a). they are swept to (b) in this round; the reversed artifacts sit in `.archive/`
- **confidence**: 95% — the wisher proposed it and confirmed the result
- **where**: `.archive/archive._.md`; the cron and sock catalogs; `howto.debounce-a-skill`; supersedes
  F9, F31, F46
- **verdict**: ruled by the wisher, 2026-12-02
