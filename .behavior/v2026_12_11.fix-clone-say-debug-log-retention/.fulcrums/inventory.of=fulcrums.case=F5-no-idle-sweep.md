# F5 — no one-time sweep for idle worktrees

- **the fork** — prune only on the writer's path, or also sweep once on a path every worktree runs
  (`rhx init`, `rhx upgrade`)
- **taken** — the writer's path only
- **why** — the wish names one path, the one that grows the dir. a sweep from `init` adds a second
  caller to a clone-domain op from the role-link domain; an idle worktree no longer grows, and
  worktrees are usually deleted once their branch lands
- **rework** — clean: `delCloneSayDebugLogsExpired` already takes `repoPath`; a second call site
  is one line
- **confidence** — 75%: the share of the box held by idle dirs is unmeasured, since that read
  crosses the repo boundary
- **where** — `writeCloneSayDebugLog` (sole caller)
- **verdict** — open
