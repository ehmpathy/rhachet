# F234 — an ask to try again is never lost

- **amended by F307**: a new event leaves a mark too, and one rule reads all three
- **amended by F309**: an ask is answered `heard`, and sent again where it wasn't
- **fork**: a wake tries each event once. an `--again`, or the empty line of an init, that comes while a wake is still at that pair finds the lock taken and leaves. if that wake had tried the event already, no one goes back to it
  - (a) let it wait: till the next event, or a stop that tells someone
  - (b) the second wake waits for the lock: it sits there, one of the sock's 32, as long as the first has runs
  - (c) the second leaves a mark, and the first looks for it before it ends
- **taken**: (c)
  - a wake sent by an empty line (an init, an enroll, an `--again`, a `quarantine del`) that finds the lock taken writes an empty file beside that lock, then tries the lock once more. so whichever order the two fall in, one of them sees it
  - the wake at work removes the mark, and only then looks again, with an empty list of what it tried
  - a new event needs no mark: it was not tried yet, and the first wake looks for those anyway
- **its cost**: the other events of that pair may spend one more try, since someone asked for one
- **the rung**: constrain, of the lock that is there
- **amends**: F182, F199, F227
- **rework**: clean · **revoke**: two-way
- **confidence**: 92%
- **where**: blueprint, contract 19, codepath d; usecase 10
- **verdict**: best-guessed 2026-12-30, from a peer review
