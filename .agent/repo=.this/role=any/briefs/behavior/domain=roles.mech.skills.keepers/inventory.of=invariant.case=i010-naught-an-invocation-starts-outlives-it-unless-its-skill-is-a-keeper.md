# i010 — naught a budgeted invocation starts outlives it, unless its skill is a keeper

## .statement

naught a budgeted invocation starts outlives the invocation, as a process or as a job scheduled for later. the one exception is a
**keeper**: a skill with `keeper: { reason }`, which leaves a process alive on purpose. that kept process lives in the
keeper's box, one per keeper per worktree, limited before the invocation starts, under the keeper's one budget.

- a role says so of its own skill; a repo may say so of a package's, in its mod of that role (F208)
- a process left by any other skill is an **orphan**: ended and struck, with a cron, a sock, and a keeper named as fixes; for a package's skill, with the mod to
  write
- a call of a scheduler (`crontab`, `at`, `batch`, `systemd-run`, `systemctl --user enable|start`) is refused, always,
  with a cron named as the fix

an orphan is found from facts about processes, never from a skill's text. true for every mech whose author does not evade
on purpose (`a006`).

## .baseline

- `fleet.asks` runs `setsid … & disown`: at its exit the child ends, and the skill takes one strike, `key: orphan`
- the keeper `use.testdb` runs `docker compose up -d --wait` and exits: the database stays alive in the keeper's box,
  unstruck. a second call finds what is already up

## .boundary cases

- a child that detaches at any instant, or clears its environment: still found
- an invocation no limit reaches: a process it leaves is not ended (`[i003]`)
- a `keeper` with no `reason`: ignored and named, so what a new one leaves is an orphan
- a keeper read well here before, whose `reason` is gone, or whose role or mod can't be read now: still a keeper, in its box, unstruck, and an init ends naught of it (F230)
- a skill that waits on its child before it exits: no orphan
- one budget for both: `time.*` totals the invocation and ends with it; `iron.*` and `proc.depth` limit the invocation and its kept
  process together
- two calls with other params (`dev.server --app web`, `--app admin`): one box, never two
- a container the keeper's command makes lands in the box, with no line in its compose file
- a kept process past its limits, with no invocation alive: the kernel ends it at once; the strike comes with the next invocation
- a kept process past its `proc.depth`, with no invocation alive: each new process is refused, and it stays up. the next invocation of any skill in that worktree, or an init, ends it, and
  strikes the trigg that filled the box, never its own (F329). a keeper that is invoked then starts afresh
- the third strike on a keeper: its box is shut, so `restart: always` starts naught there, until a `del`, or an invocation on a trigg
  the quarantine does not cover (F127)
- a kept process that lands outside the box: a warn that names it, at the keeper's next invocation and at the stop; never
  refused, never struck
- a keeper's role removed, or its worktree deleted: `rhx init` ends the kept process
- a scheduler called by a human's own shell, or a read of one (`crontab -l`): untouched
- the keyrack daemon, started by an invocation's `rhx keyrack unlock`: rhachet's own, never an orphan, never struck. it has no budget and no box, is never quarantined, and a role declares naught for it (S156)
- a clone enrolled by an invocation, with `rhx enroll --async`: no part of that invocation, never an orphan, never struck. it leaves the invocation before its address is
  printed, so the invocation's limits are not its own (F191). one enrolled with a terminal is waited on, and ends with its invoker
- a clone enrolled by an invocation with a disk key: exit 2 at once, with the fix. the invocation may write in its own dir alone, and no brain could live in there (F212)
- a package's skill that leaves a daemon, in a repo that wrote `.agent/budget.mech.yml`: an orphan, till the repo's mod says `keeper: { reason }` (F208). `mech cost` calls it out before that, and its first strike prints the mod, with two left (F232). a mod can't take a
  `keeper` away

## .break paths

- a process that leaves its invocation unseen · a guard that reads skill text, which a rename defeats · a kept process that
  starts before its limits are on · a refusal that names no fix · a typo that ends a keeper

## .demo

`case=7` · `case=10` (`fleet.asks`) · `case=14` · `case=19` (`use.testdb`)
