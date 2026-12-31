# F268 — what a clone was told has one writer, that clone's own stop

- **amended by F299**: a clone's boot writes that file too, as it tells a quarantine set by hand. it is the same clone's dispatcher, so it is one writer yet
- **fork**: each clone has a file of what its turn was told. F264 has an `--again` and a `del` take a line out of it, in every clone's file, from any clone. so a stop and a peer's `--again` may write one file at once, with no lock: a line comes back, and a retry that failed is told to no one
  that turn, or a line goes, and a fact is told twice
  - (a) a lock on each such file: a stop would wait on a peer's command
  - (b) one writer per file. who asks for a retry leaves a mark of its own, and the stop reads it
- **taken**: (b)
  - an `--again`, or a `del` that leaves the pair no failed event, writes a new mark for that stream and skill once it has changed the event
  - a stop reads the marks before the events. a line written under an older mark no longer counts, once a turn, so F264's words are still so: a retry that fails is told once more a turn
  - the order is what makes it safe: a mark read too early means that the next stop reads the new one, never that a fact is skipped for good
- **the rung**: eliminate, of each writer but one
- **what it costs**: one small file per stream and skill that was ever asked to try again, in the box's runtime dir, gone at a reboot
- **amends**: F255, F257, F264
- **rework**: clean · **revoke**: two-way
- **confidence**: 92%
- **where**: blueprint, contracts 16 and 19, codepath d
- **verdict**: best-guessed 2026-12-30, from a peer review
