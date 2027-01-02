---
rework: clean
revoke: two-way
---

# F393: what a dir has is read off the ledger, never off the gate's count

- **the fork:** `statistics` tells what each skill has on the disk. the blueprint has it read the gate's own count file, by `asMechDiskCount`. each record already has that figure, as its invocation ended.
- **taken:** the last record of each skill and worktree says it, and `asMechDiskCount` isn't made. `cost` says of each disk sum whose dirs it counts, as a part of that sum (`counts`), beside its key.
- **weighed:** a count file is seven bare numbers that two languages would have to agree on, and it is gone at each boot, while the ledger stays. what the ledger can't tell is a dir whose skill had no invocation in the span: it isn't listed. a dir emptied by hand reads as it was, by either way.
- **confidence:** 92%
- **where:** `genMechSumsTally`, `asMechCostReadout`, `asMechStatisticsReadout`; it takes `asMechDiskCount` out of contract 15
- **verdict:** null
