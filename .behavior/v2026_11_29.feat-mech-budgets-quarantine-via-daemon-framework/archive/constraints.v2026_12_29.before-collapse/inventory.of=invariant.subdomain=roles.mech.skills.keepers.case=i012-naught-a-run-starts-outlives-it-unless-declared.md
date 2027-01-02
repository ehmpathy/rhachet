# i012 — naught a budgeted run starts outlives it, unless its skill is a keeper

## .statement

naught a budgeted run starts outlives the run, as a process or as a job scheduled for later, unless its skill is a
keeper: a skill with `keep` and a `reason`, that leaves a process alive on purpose. what a keeper leaves alive is its
kept process. it lives in the keeper's box, which rhachet makes, one per keeper per worktree, capped before the run
starts. a job scheduled for later is never allowed, since no key lets a run call the os's scheduler.

any process left at the exit of a run whose skill is no keeper is an orphan: ended and struck, and the strike names a
cron, a sock, and a keeper as the fixes. a run that calls `crontab`, `at`, `batch`, `systemd-run`, or `systemctl --user
enable|start` is refused at its call, and the refusal names a cron as the fix. an orphan is found from facts about
processes, never from a read of a skill's text. a run that no budget reaches is only measured: a process it leaves is
not ended (`[i008]`). this is true for every mech whose author does not evade on purpose (`a006`).

## .baseline

- `fleet.asks` runs `setsid … & disown`. at its exit the detached child still lives, so the child ends, and
  `fleet.asks` takes one strike, `key: orphan`, fix: move the refresh to a cron
- the keeper `use.testdb` declares `keep: { reason: tests in later turns share one postgres }`. its skill runs
  `docker compose up -d --wait` and exits; the database stays alive in the keeper's box, and the run is unstruck. a
  second call runs the skill again, which finds what is already up
- a skill that calls `crontab -e` is refused at the call, with a cron named as the fix: a trigg of kind cron in the
  role's `triggs`, which `rhx init` installs

## .boundary cases

- a child that detaches, at any instant: still found at exit
- a child that clears its own environment: still found; the find reads no environment
- a keeper's run and its kept process: one budget. `time.*` totals the run and ends with it; `iron.*` and `proc.depth`
  cap the run and the kept process together; a keeper has no budget apart
- `dev.server --app web` and `dev.server --app admin`: one keeper, one box
- a kept process: named at boot, at stop, and in `statistics`, with its reason
- a keeper's skill run by path, not via `rhx`: an ordinary child of its caller; left at the exit, an orphan
- a kept process that calls `rhx <skill>`: a run of its own, with its own budget and strikes
- who may call a keeper: any run, any hook or cron, any human. no list of callers exists
- a keeper with no `reason`: its entry is skipped whole and named with its fix; in a package, its build fails
- a kept process that lands outside the box (another engine, a skill that names docker's socket itself, a command that
  starts it with no `rhx`): named by the keeper's next run and at the stop, with a warn; never refused,
  never struck
- a kept process past its caps after the run: ended at once; the next run of rhachet reads the count off the box and
  writes the strike, on the keeper and the trigg that started it
- the third strike on a keeper: its box is shut and all in it ended, so `restart: always` starts naught there; a `del`
  opens it
- `rhx roles keepers del --skill <s>`: ends its kept process; `rhx init` ends those of a role or a worktree that is gone
- the keyrack daemon: rhachet's own. rhachet starts it in a box of its own, outside the caller's run, under a budget it
  ships; a role declares no more than its `keyrack.yml`
- a call while the role's or the repo's `budget.sum` is full: refused, exit 2, unstruck (`[i010]`)
- a skill that backgrounds a child and waits on it before exit: no orphan
- a sock's socket: owned by its host, never by a run; no run is struck for it
- a role's own run that listens on a port: a leftover at its exit, an orphan
- a scheduler called outside any rhx run (a human at a shell), or by `rhx init` for a declared trigg: untouched
  (`[i014]`)
- a read of a scheduler (`crontab -l`, `systemctl --user status`): passes through
- a process moved out of its run on purpose, or a scheduler called by absolute path: deliberate evasion, out of scope
  (`a006`)

## .break paths

- a process that leaves its run unseen · a pid reused by an unrelated process · a guard that reads skill text, which a
  rename defeats · a keeper that starts with no reason · a kept process that starts before its limits are on · a call of
  a keeper that waits on the kept process, so its caller never ends · a scheduled job that slips past the refusal · a
  refusal that names no fix · a fault of the keyrack daemon that strikes the role that reads a key · a fault here that
  blocks `rhx init`, `rhx enroll`, or a boot

## .demo

`case=7` · `case=10` (`fleet.asks`) · `case=14` · `case=19` (`use.testdb`)
