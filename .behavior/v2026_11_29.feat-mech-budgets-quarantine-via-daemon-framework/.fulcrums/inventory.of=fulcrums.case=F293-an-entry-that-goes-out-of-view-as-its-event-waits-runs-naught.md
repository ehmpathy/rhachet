# F293 — an entry that goes out of view as its event waits runs naught

- **amended by F301**: no wake waits, so the case is now a wake that finds no entry: it stays `kept`, as ruled here
- **amended by F318**: such an event keeps its tries, and is judged once more as it is picked
- **amended by F313**: `unseen` is written by a round too, for a pair it passes over, so a stop never says that such an event waits for room. once the entry is back, the stop says to run `rhx init`, since on a quiet stream no one else would ask
- **fork**: an event waits up to 10 min for room. a typo or a rebase in that time takes its entry out of view: the unit still names it, and there is no call left to run. what does its wake do?
  - (a) run the call it read before the wait: an older call, against F284
  - (b) a bad try: it did no wrong
  - (c) as for an entry that was out of view when the wake began: `kept`, `unseen`, no try spent, and judged once it is back
- **taken**: (c). `getOneMechSockPairBlock` has `unseen` among its answers, by `getOneMechEntrySight`, and is asked before each pick, so a long wake between two runs is covered too
- **the rung**: reuse, of F266
- **amends**: F288
- **rework**: clean · **revoke**: two-way
- **confidence**: 95%
- **where**: blueprint, "a place", codepath d; `[i018]`
- **verdict**: best-guessed 2026-12-30, from a peer review
