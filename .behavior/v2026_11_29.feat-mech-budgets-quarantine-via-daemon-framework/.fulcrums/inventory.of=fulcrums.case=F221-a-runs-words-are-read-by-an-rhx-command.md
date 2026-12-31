# F221 — a run's words are read by an `rhx` command

- **amended by F249**: a notice prints that command only where the words are: a cron's, a sock's, a keeper's
- **fork**: a notice prints `journalctl --user --identifier rhachet-<run>`. a clone may not run that unasked: no paved path fits it, so a person has to step in to see why an event failed
  - (a) ask each repo to allow `journalctl`: one more line in each repo's settings
  - (b) a verb of ours that prints them
- **taken**: (b): `rhx roles mech ledger --run <run>` prints that run's record, and then what it printed. `rhx roles mech …` is allowed already
- **one flag on one verb** serves a tick, an event, and a keeper alike, since each has a record with its run's name
- **the rung**: reuse, of `ledger`
- **amends**: F186
- **rework**: clean · **revoke**: two-way
- **confidence**: 92%
- **where**: blueprint, contracts 8, 13, 16, and 17; `[g004]`; `case=18` [t5]
- **verdict**: best-guessed 2026-12-30, from a peer review
