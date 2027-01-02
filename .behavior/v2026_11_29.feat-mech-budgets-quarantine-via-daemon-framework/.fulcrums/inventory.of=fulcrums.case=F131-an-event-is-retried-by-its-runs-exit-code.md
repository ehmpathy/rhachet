# F131 — an event is retried by its run's exit code

- **amended by F182 and F187**: this is for a run of one event; and an event past its tries reads `failed`, never "quarantined"
- **amended by F197**: a run cut by a sum, or `interrupted`, spends no try

- **fork**: a run on an event ends by itself, with a bad exit (github answers 500; the event names a pr that is gone). the
  vision says only that a cancelled run is retried. (a) never retried; (b) always retried; (c) by its exit code
- **taken**: (c)

  | exit | means here | the event |
  |---|---|---|
  | 0 | done | `ran` |
  | 2 | a constraint: a retry cannot help until someone fixes it | `failed`, at once; whoever it was for is told |
  | any other | a malfunction: a retry may help | tried again, to 3 tries, then the event quarantine |

- **why**: these are the codes every skill already uses (`rule.require.exit-code-semantics`), so no new word is needed. (a)
  would lose a review to one bad answer from github; (b) would run a hopeless event three times
- **no strike**: it broke no budget. a strike is for a breach alone (`[i008]`)
- **the cost**: a skill may run twice on one event. that was so already for a cancelled one
- **rework**: clean — one branch where a run ends
- **confidence**: 75%
- **where**: `[i018]`, `[i008]`, usecase 10 of `2.1.criteria.blackbox.yield.md`; found by the matrix, stone 2.2
