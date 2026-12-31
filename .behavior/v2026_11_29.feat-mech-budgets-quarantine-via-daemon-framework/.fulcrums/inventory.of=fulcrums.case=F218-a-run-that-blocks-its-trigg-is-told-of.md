# F218 — a run that blocks its trigg is told of

- **amended by F258**: once an init gave it a wall, no stop speaks of it, past that wall or not
- **amended by F227**: no `kill` is printed; once a `time.wall` is written, `rhx init` ends the run that is past it

- **fork**: a cron's skill hangs on a network call, with no `time.wall`. systemd starts no second run, and the record of the ticks it ran past is written as it ends, so never. a sock's entry is the
  same: its events wait. for days, and no one is told. what ends that?
  - (a) a default `time.wall` for a woken run: rhachet ships no limit that no one wrote (`[i003]`)
  - (b) end it at its next tick: the same, by another name
  - (c) tell of it, from what is there: its run's file has its trigg and its start
- **taken**: (c). a stop names a cron's run that is alive past its next tick and past 10 minutes, and a sock's run alive past 10 minutes with events that wait behind it. it says for how long, how
  much waits, `time.wall` as the cure, and the `kill` that ends it now
- **`rhx get cron://…` and `rhx get sock://…`** show a run that is alive, and since when, beside the last one that ended
- **a run with a `time.wall` is told of never**, however long that is: it ends by itself. so a cron that is meant to run past its next tick says so by a wall, and the stop is silent
- **the rung**: reuse, of the run's file and the notices
- **amends**: F177
- **rework**: clean · **revoke**: two-way
- **confidence**: 88%
- **where**: blueprint, contracts 16 and 17; usecases 9, 10
- **verdict**: best-guessed 2026-12-30, from a peer review
