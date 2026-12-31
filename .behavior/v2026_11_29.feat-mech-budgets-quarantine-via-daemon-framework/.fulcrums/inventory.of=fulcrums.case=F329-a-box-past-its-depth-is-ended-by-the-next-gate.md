---
rework: clean
revoke: two-way
---
# F329 — a box past its depth is ended by the next gate, and struck on the trigg that filled it

- **amended by i038**: the strike, the shut, and the open are one part, `setMechKeeperBoxSettledWithinLock`, under one take of the box's lock. as three operations that each take it, the second would have waited on the first
- **amended by i037**: the box is shut and opened again, by the two operations a quarantine and its `del` have. a plain stop leaves the node there where docker starts a container again meanwhile. probed, `rhx mech.box.anew.probe`, 2026-12-30: two `restart: always` containers, one slow to stop: after a stop the same node, its figure still there; masked first, gone after 2.2 s, and both back by themselves in a new one
- **amended by i036**: the slice is stopped as soon as the breach is on record, not at the next fill. so the figure goes with its node, and no later start reads that breach again. it is judged by `pids.max` as the kernel has it, never by the file
- **fork 1**: a kept server fills its box with tasks at night. the kernel refuses each new process and ends none. by day a call comes, and can start naught. whose breach is it?
  - (a) the run's at work, as F170 had it: a call is struck, and in time quarantined, for what a boot hook started. and with no run at work no one hears of it
  - (b) `proc.depth` caps a keeper's run alone, and its box has none: a fork bomb in a kept server would have no cap
  - (c) the box's, as ram and disk are: one operation strikes, on the trigg that filled it
- **taken**: (c). `MechBoxBreachKey` is made from the key table, `answer: 'strike'` and `caps: 'box'`, and each key of it must have a trace, or it won't compile
- **fork 2**: who ends the box? the kernel won't
  - (a) no one: a server goes on half dead, and each call that comes fails
  - (b) the next gate here, or an init, before a run joins it. so whoever calls next has a fresh one, unstruck
- **taken**: (b). till then it is up, and refused each new process. that is the one key of a box whose end isn't at once
- **fork 3**: what tells, hours later, that it went past?
  - (a) the kernel's count of refused forks: on 6.8 it is kept on the node of whoever forked. the box's own stays 0
  - (b) the most tasks the box ever had, `pids.peak`, with the kernel's cap one above the budget: full to the last is no breach, one more is
- **taken**: (b)
- **probed**, `rhx mech.box.depth.probe`, 2026-12-30, kernel 6.8: 16 tasks under a budget of 16: peak 16. 30 asked for: peak 17, 13 refused, the box's own count 0. the figure outlives all in the box, and is 0 once the slice is stopped and started
- **the rung**: reuse, of `setMechKeeperStrikes`, and of a figure the kernel has
- **what it costs**: one task more than the budget is let in, and a box is made again after such a breach. a depth lowered below what is up waits for the next fill, `unkept`
- **amends**: F114, F132, F170, F305
- **confidence**: 91%
- **where**: blueprint, contracts 1 and 14, codepath e; `[i008]`, `[i010]`, usecase 13
- **verdict**: null
