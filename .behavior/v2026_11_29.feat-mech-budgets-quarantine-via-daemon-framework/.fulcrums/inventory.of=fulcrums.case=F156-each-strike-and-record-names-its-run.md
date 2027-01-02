# F156 — each strike and each record names its run, so a run settled twice counts once

- **fork**: a gate may be killed after its settler wrote the strike and before the run's file is gone. the next gate finds that file with
  no lock, and settles the same run again: two strikes for one run
  - (a) let it be; it is rare
  - (b) name the run on each strike and each record. a strike for a run already there is not added; a reader drops a second record
  - (c) remove the run's file before the strike is written
- **taken**: (b)
- **why**: `[i013]` says exactly one record per run, and one strike too many can quarantine a skill at its second breach. (c) turns the
  fault around: a gate killed in between would lose the strike, and leave no trace of the run
- **rework**: clean — one field
- **confidence**: 90%
- **where**: blueprint, contracts 9 and 10; `[g005]`
- **verdict**: best-guessed 2026-12-30
