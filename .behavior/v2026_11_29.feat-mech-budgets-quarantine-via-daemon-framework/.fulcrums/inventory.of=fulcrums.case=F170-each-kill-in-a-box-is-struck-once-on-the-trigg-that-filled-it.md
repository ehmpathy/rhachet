# F170 — each kill in a keeper's box is struck once, on the trigg that filled the box

- **amended by F329**: `proc.depth` is the box's too, no longer the run's own
- **amended by F327**: each breach, not each kill: one leak may end several processes. one by the host strikes no one
- **amended by F325**: a kill at the cap of a sum strikes no one
- **amended by F324**: a disk breach in a box is struck by the same operation, under a name of its own
- **amended by F179**: kills not yet read are struck before the line is written again

- **fork 1**: a boot hook starts postgres; later a call finds it up. on which trigg do the night's kills strike?
  - (a) on the last run's: the call would be quarantined for what the hook started, and the hook would go on
  - (b) on the trigg that found the box empty and filled it
- **taken**: (b). the box's line is written only where the box was empty as the run began, under the box's lock
- **fork 2**: the box breaches its ram while the keeper's own run is still at work. who strikes?
  - (a) that run's gate, under the run's name; then the next gate sees the box's count higher, and strikes again under the kill's name
  - (b) one operation, `setMechKeeperStrikes`, for every kill in a box, whenever it falls, always under the kill's own name
- **taken**: (b). the run is ended, exit 124, and its own record has `struck: 0`; the strike is the kill's
- **what stays the run's own**: `time.wall`, `time.cpu`, and `proc.width`
- **in the ledger**: a kill has a record of its own, `event: struck` (F172), so `ledger` shows the three of a night, as `case=19` [t3] has them
- **rework**: clean
- **confidence**: 90%
- **where**: blueprint, contract 14 and codepath e; `[i006]`, `[i008]`; F127, F132
- **verdict**: best-guessed 2026-12-30, from a peer review
