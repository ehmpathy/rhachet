---
rework: clean
revoke: two-way
---
# F332 — a ram figure says how much of it is file cache

- **fork**: the kernel's most of a node counts the file pages it cached there, which it gives back before it ends anyone. a skill that reads more file data than its cap always reads as near its budget, and a higher one fills too. what does a report say?
  - (a) the most, less the cache: one figure, and a wrong one. the most may have been real use at noon, and the cache of an hour later; whoever sets a budget by it has a sound run ended
  - (b) the most as it is, how much was cache as the run ended beside it, and no "near" mark where the rest is well below the budget
- **taken**: (b). `ramCache` on a record, `ram.cache` in `box`. the figure errs high, as before, and the advice settles
- **what is cache**: `file` less `shmem` of `memory.stat`. shared memory is in `file` too, and with swap shut off it can't be given back: a postgres has its buffers there
- **not taken**: the same for `spentBy: 'self'`. what a run had at its peak, and when, is known to no one, so a run that read many files may be blamed for a sum its peers filled. one try of an event, never a strike: a limit, declared
- **the rung**: add, of one figure. no earlier rung: no figure on record tells use from cache
- **amends**: F18, F206, F310
- **confidence**: 92%. by the kernel's own guide, and one read of this box's nodes; the test reads a file past the cap
- **where**: blueprint, contracts 8, 9, and 17; `[g005]`
- **verdict**: null
