---
rework: clean
revoke: two-way
---
# F324 — a disk breach in a keeper's box ends the box, and is struck once

- **superseded by F335**: a keeper takes no disk key in this work. what is below is kept for the followup, `.cascades/CL001`
- **amended by F328**: that line is in the file of the run the counter began in, whose lock it keeps, so a counter that is gone is seen too
- **fork**: a server that a keeper keeps up logs into its own dir past the disk size, hours after its run. its gate is gone, and a counter of its own is all that sees the write. what then?
  - (a) that write is refused, and each one after it, with no word to anyone
  - (b) a keeper has no disk key
  - (c) the box is ended, as at a breach of ram, and the breach leaves a name that the next gate reads
- **taken**: (c)
  - the counter refuses the write, writes one line, `disk/<skill>.breach`, in the runtime dir, and ends all in the box. `setMechKeeperStrikes` reads it, and stays the only one that strikes for a box
  - its name is the box and when it was filled, so one fill is one strike at most, however many counters saw it, and however often the line is read
  - with the keeper's own run at work it is the same: that run ends, `box-kill`, unstruck, and the strike is the box's
  - the box's two disk caps are beside its dir's count, where that counter reads them, so a cap raised or lowered binds what is up. a box has one cap for every trigg (F305), so no two runs differ over it
  - what was up before its skill had a disk key can't be fenced any more: `unkept`, and named, till the box is filled anew
- **why not (a)**: the experience catalog promises the reverse, `frame.keeper.disk`
- **why not (b)**: it is the smaller design, and a keeper's right to these keys was ruled (q34). that is a call for the wisher, and is put to them as a question
- **the rung**: reuse, of the count file for the caps, and of `setMechKeeperStrikes` for the strike. new is one file of one line
- **amends**: F87, F170, F305, F321
- **confidence**: 90%
- **where**: blueprint, contracts 14, 15, 16, 20, codepaths a and e; `[i008]`; `frame.keeper.disk`
- **verdict**: null
