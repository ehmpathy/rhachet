---
rework: clean
revoke: two-way
---
# F323 — what a run prints is its caller's to keep

- **fork**: a hook's stdout is a file of the dispatcher's, and `rhx <skill> > out.txt` hands over one of the caller's. does a write to one count toward the skill's disk keys?
  - (a) yes, till the next scan, which doesn't find it
  - (b) no: it is never counted, refused, or slowed
- **taken**: (b)
  - as a run starts, its gate notes the device and inode of each regular file it hands over open, and keeps each open itself, so that inode can be no other file's meanwhile
  - the counter asks for a descriptor's kind already, by one `fstat` per write; the same answer has both numbers
- **why not (a)**: a guard at `'B 0'` is struck for the reason it prints, and quarantined at the third. a skill that clears a full dir is ended at the first line it prints
- **what it costs**: a run may fill its caller's file, as today. a caller who wants that capped has a disk key of its own
- **the rung**: eliminate, of a charge that the next scan took back
- **amends**: F81, F321
- **confidence**: 95%
- **where**: blueprint, contract 15, codepath a, `disk.c`; `[i005]`
- **verdict**: null
