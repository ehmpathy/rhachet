# i011 — the live runs of one skill stay within its `proc.width`

## .statement

the live runs of one skill never pass its `proc.width`, over every trigg and every caller. each run counts as one root
task, whatever lives under it. no entry sets a `proc.width`; an entry's budget narrows its own run only (`[i007]`). a
cron entry and each copy of a sock entry run one run at a time, always: one run, or one copy, at a time, whoever calls.
the kind decides the response at the cap; whether each strikes is `[i002]`'s:

| kind | a start past the cap |
|---|---|
| skill (and a hook) | refused before its first process |
| cron | the tick starts no run; one record, `event skipped`; the next tick comes anyway |
| sock | the event stays `kept`; the live run's successor serves it, oldest first |

## .baseline

- skill: `git.crew.poll` at `proc.width: 'TASK 4'`. the fifth concurrent caller is refused and struck; the four finish.
  the callers may be a hook, a cron, and three humans: all five count
- cron: `git.repo.bundle` on `cron://PT1H`, whose run takes 75m. the tick at 60m starts no run and records `skipped`;
  the next run starts at the first tick after the last ends
- sock: `phone.text` gets three events while one run of `@:sub3`'s copy lives. each reads `kept` at once; the three run
  after it, one by one, in the order kept
- keeper: `git.pull.watch.server` leaves a process alive. a second call runs the skill again, and it counts as one root
  task of the skill, like any call

## .boundary cases

- five skill callers that start at the same instant: exactly four admitted
- a run that exits as a start comes: the start is admitted if the exit came first
- a run started by path inside another run, not via `rhx`: counted under its caller's node, never under this skill's
  `proc.width` (F13, F74)
- a run whose watch died: its slot frees once its pid no longer lives
- a run cancelled at its breach: its exit frees its slot; a sock's event is retried (`[i018]`)
- a box asleep across several cron ticks: one run at wake, never one per missed tick (F67)
- two events set at the same instant into one copy: both kept, in one order, run one after the other
- the tree's copy and a clone's copy of one sock: two copies, each with a width of its own; both may run at once
- two entries on one sock that match one event: both may run at once, within the skill's `proc.width` if they invoke one
  skill (`[i020]`)
- a sock event kept while a run lives, and no later event: the live run drains it before it exits (F51)
- a `proc.width` on an entry of any kind: refused where authored
- a descendant of a kept process: counted under `proc.depth`, never `proc.width`
- the same skill with other params (`dev.server --app web`, `dev.server --app admin`): one skill, one count

## .break paths

- two starts that each count three live and both start · a slot that outlives its run, so the skill never runs again ·
  two runs of one cron or one copy at once · a sock order kept in memory and lost at a crash · an event kept and never
  run because no wake followed · a count read per entry or per caller, not per skill

## .demo

`case=10` [t1] · `case=11` · `case=14` [t0], [t1] · `case=15` [t1]
