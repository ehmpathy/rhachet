# F188 — a unit's `PATH` is kept while its `node` is there

- **amended by F217**: a `PATH` whose `node` is gone is told of at each stop, with `rhx init`

- **fork**: init writes the `PATH` it ran under into each unit. two shells differ, so each init writes the other's units again, and "a second init
  changes naught" is false. (a) compose a `PATH` of ours; (b) leave a unit alone where its `PATH` is all that differs
- **taken**: (b), save where that `PATH` no longer leads to a `node`, or init was asked for them by name, `rhx init --mechs crons`
- **the rung**: constrain. (a) would lose the dirs a person's skills need, and we can't know which
- **what is left**: a tool put in a new dir is not found by a cron until `rhx init --mechs crons,socks`
- **rework**: clean · **revoke**: two-way
- **confidence**: 88%
- **where**: blueprint, contract 13; usecase 9
- **verdict**: best-guessed 2026-12-30, from a peer review
