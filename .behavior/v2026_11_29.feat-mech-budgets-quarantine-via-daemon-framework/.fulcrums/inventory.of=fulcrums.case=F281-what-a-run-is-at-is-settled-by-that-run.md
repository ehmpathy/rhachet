# F281 — what a run is at is settled by that run

- **fork**: as an entry goes, the sync marks what it owes `failed` (F211). an event that a run is at reads `kept` too, so it is marked as well. the stop then prints an `--again`, and typed, it runs that event a second time beside the first (`[i018]`)
  - (a) a fourth status, "at work": a crash leaves it behind, and each reader has one more case
  - (b) an `--again` that looks for a run alive: the stop still says `failed` of what may end well
  - (c) the pair's lock decides. a wake has it from the pick to the outcome, so the sync tries it, and leaves the pair alone where it is taken. the wake reads the unit before each pick and as a run ends, and settles the pair itself
- **taken**: (c), and for a clone's exit too, with `no-recipient`
  - an exit 0 is `ran`; any other end is `failed`, with no more tries, and all the pair still owes reads the same
  - the unit is written before the lock is tried. a wake may have had its last look just before that, and not have let go yet. so a sync that finds the lock taken leaves the mark that an `--again` leaves (F234), and tries once more; a wake looks for that mark once it has let go. so either the sync finds it free, or the wake finds the entry gone
  - the part that marks runs within the lock, for whoever has it, since a wake that tried its own lock a second time would be refused
  - that wake dies: the lock is free, and the next sync marks what is left
- **the rung**: reuse. the lock, its order, and that look at the unit were there
- **what it costs**: one lock, tried once per pair, in a sync that takes an entry away. what waits behind a long run of a gone entry is told of only as that run ends, or as that run hangs (F282)
- **amends**: F211, F216, F265
- **rework**: clean · **revoke**: two-way
- **confidence**: 95%
- **where**: blueprint, contracts 12, 13 and 19, codepaths d and f; usecase 9; matrix 10; `[i018]`
- **verdict**: best-guessed 2026-12-30, from a peer review
