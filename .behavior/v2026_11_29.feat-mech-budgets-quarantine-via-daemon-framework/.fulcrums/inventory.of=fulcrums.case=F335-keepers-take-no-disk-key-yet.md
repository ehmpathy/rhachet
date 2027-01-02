---
rework: clean
revoke: two-way
---
# F335 — keepers take no disk key yet

- **fork**: may a keeper have `iron.disk.size` or `iron.disk.rate`?
  - (a) yes, by a counter of ours that goes on after the run, for as long as the server is up (F324, F328)
  - (b) not in this work: the key is refused by name, and disk limits for keepers are a followup
- **taken**: (b), ruled by the wisher (S171)
  - a disk key on a keeper, its own or an entry's, is a fault, `ignored`. it runs under its other keys. a publisher's own build refuses it; no init and no enroll fails
  - a mod that says `keeper` of a package's skill with such a key: that word wins, with no fault, since no one here can mend the package. `mech cost` says that the key isn't kept
  - a keeper has no fence, no counter, and no place in a disk sum
- **the rung**: eliminate. gone with it: a process of ours that outlives its run, two kinds of line in a run's file, one field of the box's, the word `counter-lost`, one cause for a box to be ended, a box's disk figure in the reports, and their tests
- **what it costs**: a server that logs without end is stopped by no budget. `define.keeper.md` says so
- **the followup**: `.cascades/CL001-disk-limits-for-keepers.md`
- **amends**: F87, F305, F321, F325, F330, F331, F333. **supersedes**: F324, F328
- **confidence**: 97%, ruled
- **where**: blueprint, contracts 1, 6, 9, 14, 15, 20, codepaths a, e, f; `[i008]`, `[i011]`, `[i013]`, `[g001]`, `a010`; `frame.keeper.disk`; q34; the keeper brief
- **verdict**: ruled 2026-12-30
