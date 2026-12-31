# F258 — an init gives a hung run the wall it lacked

- **amended by F278, F282**: a run whose entry no unit names has the longest wall among its skill's entries of that kind, or with none left, the skill's own
- **fork**: F227 has an init end a hung run once it is past the wall its skill has now. a younger run was left alone, with "the stop says when an init will end it". that takes a second init at the right time, and the turn was told of that run already (F255), so no stop says so. the cron
  stays blocked, in silence
  - (a) the key of that notice has the wall in it, so the stop tells it once more, and a clone waits to run a second init
  - (b) the init gives the wall to the run's own gate, which ends it as it runs out
- **taken**: (b)
  - the init finds the run's entry by its id (F276), writes the wall into the run's file, and sends `SIGUSR1`. the gate reads that line, and sets its timer to the wall less what the run has used. the gate has that timer already, for each run with a wall. it never looks for its own line of the flat file, since the entry's call may have changed (F272)
  - one that is past it ends at once; a younger one ends by itself, and the init's readout says at what time
  - it is written in the run's file as one more `value` line, so whoever settles that run reads the same wall
  - the run has a wall from there, so no stop speaks of it
  - unstruck, as F227 has it: it began with no limit
- **the rung**: eliminate. the second init, and the branch for a younger run, are gone
- **what it costs**: one signal, which only a run that began with no wall ever gets
- **amends**: F227, F218
- **rework**: clean · **revoke**: two-way
- **confidence**: 90%
- **where**: blueprint, contracts 8, 16, 20, codepaths a, f; usecase 9; `case=6` [t6]
- **verdict**: best-guessed 2026-12-30, from a peer review
