# F227 — a run that hangs is ended by the wall it lacked

- **amended by F284**: one that waited for room as the wall was written starts under it
- **amended by F258**: a younger run is given that wall too, and ends by itself, with no second init
- **amended by F234**: the event it was at is tried again, though the wake at work had tried it
- **fork**: a cron's run hangs, with no `time.wall`, and blocks each later tick. F218 had the stop print `kill <pid>`, that of the skill's own shell. that ends the shell and not the command it waits on;
  what is left counts as an orphan, and may strike; and a clone may not run a `kill` unasked. what ends it?
  - (a) print a `kill` of the whole group: a skill may have made groups of its own, and a clone still can't run it
  - (b) a new verb that ends a run: one more to learn, and the next run hangs the same way
  - (c) the wall that cures it: once written, `rhx init` ends each run that is past it
- **taken**: (c). one edit and one command, both open to a clone, and the next run is under the same wall. init asks the run's own gate, by `SIGUSR1`, which ends the whole node: recorded `interrupted`, unstruck,
  naught noted as left, and an event it was at spends no try
- **which runs**: a cron's or a sock's, alive, that began with no wall and is past the one its skill has now. a call has someone at it, and a hook has claude's own limit
- **the rung**: reuse, of the gate's own end of a run; one small operation finds them
- **amends**: F218, its printed `kill`; demo `case=6` [t6]
- **rework**: clean · **revoke**: two-way
- **confidence**: 88%. an init that ends a run is new; it does so only where someone wrote a wall that the run is past
- **where**: blueprint, contracts 8 and 16, codepath f; usecases 9, 14
- **verdict**: best-guessed 2026-12-30, from a peer review
