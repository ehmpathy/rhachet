# F129 — the quarantine verbs converge

- **fork**: what `set` and `del` do where quarantines overlap, which no constraint said
- **taken**:

  | act | outcome |
  |---|---|
  | `set` what is already set, by the same picks | one quarantine still: the first `since`, the latest reason; exit 0 |
  | `set` a skill no role here has | exit 2, the closest names listed, so a typo never looks like a quarantine |
  | `set` a trigg that naught runs on | it is set, and the reply says naught runs on it now |
  | `del --skill x`, with x quarantined on two triggs here | both lift: a pick left out means all |
  | `del` with a quarantine of its own here, and a wider one over it | its own lifts; the wider one is named, with its `del`, since the skill is still refused; exit 0 |
  | `del` with only a wider one over it | naught lifts, exit 2, the wider one named (as before, `[i009]`) |

- **why**: a verb run twice ends in the same place, and no reply leaves the caller to believe a skill is free when it is not
- **rework**: clean
- **confidence**: 80%; the exit 0 of the fifth line, 65%
- **where**: `[i009]`, `g004`, usecase 7 of `2.1.criteria.blackbox.yield.md`; found by the matrix, stone 2.2
