# F150 — how near a role came to its sum is read from the ledger

- **amended by F310**: the figure is the kernel's own count, kept in each record. (b) does read low: it has no part for a callee of another role, nor for what a keeper keeps up
- **fork**: `cost` says how near a role's live runs came to `budget.sum`. from where? (a) the kernel's peak on the role's
  node; (b) the records: at each start, add the peaks of the runs alive then
- **taken**: (b), printed as "at most"
- **why not (a)**: that peak never resets on this kernel, and it goes with the node, so it can't answer for a span of time
- **what it gives up**: runs seldom peak at one instant, so (b) reads high. it never reads low, which is the safe side for a
  person who sets a sum
- **rework**: clean — one transformer
- **confidence**: 80%
- **where**: usecase 17; `asMechCostReport`
- **verdict**: best-guessed 2026-12-29
