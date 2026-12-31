---
rework: clean
revoke: two-way
---
# F325 — a box ended by a full sum strikes no one, and is told of

- **amended by F327**: `oom` is no count of breaches, so none is read off it: it says whose cap was met, and the journal's times say how many. a kill by the host is an end of this kind too
- **fork**: a role's ram sum is full, and the kernel ends the postgres that a keeper keeps up. the box's kill count rises by one, as it would past its own cap. is the keeper struck?
  - (a) yes: a kill in a box is a strike, whichever cap it was
  - (b) no: a breach of a sum strikes no one (`[i008]`), in a box as anywhere
- **taken**: (b)
  - for ram the kernel tells the two apart. a kill at the cap above raises the box's `oom_kill` and leaves its `oom` as it was; one at the box's own cap raises both. probed, `rhx mech.box.whose-kill.probe`
  - of the kills since the last read, as many strike as `oom` rose by, at most all of them. so the box's line has that count as well
  - for the disk, the line of the breach says whose cap it was (F324)
  - such an end is a record, `event: ended`, `struck: 0`, `why: role-spent` or `repo-spent`, and a notice, once: else a database would be gone overnight with no word why
- **why not (a)**: three nights of a role's other skills at their most would quarantine a sound keeper
- **the rung**: constrain, by a count the kernel has already
- **what it costs**: one more word for `event`, and one more kind of notice
- **amends**: F132, F170, F206
- **confidence**: 93%
- **where**: blueprint, contracts 9, 14, 16, codepath e; `[i008]`, `[i013]`, `g005`
- **verdict**: null
