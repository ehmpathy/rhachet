# F159 — a run's file has its name only while its gate lives, and carries the verdict before the kill

- **fork**: F149 says "a file with no lock on it is a run whose gate died". but the file was made and then locked, so for an instant a
  sound run looks dead, and a peer would end it. how is that instant closed?
  - (a) a peer looks twice, some time apart
  - (b) the file is made with no name, locked, written, and only then named; at the end it loses its name first, and its lock after
- **taken**: (b). the kernel has just this: a file opened by `O_TMPFILE`, then given a name by `linkat`
- **probed**, `rhx mech.gate.life.probe`, 2026-12-30: 6 writers and 4 readers for 2 s

  | order | runs | looks at one alive | read as dead |
  |---|---|---|---|
  | named, then locked | 268,342 | 75,535 | 62,126 |
  | locked, then named | 169,666 | 121,201 | 0 |

- **what a peer does**: it tries the lock. where it gets it, and the file still has a name, the gate died, and the peer owns the run's
  end from there, with the lock kept as it works. where the name is gone, the run ended in order
- **it carries the verdict too**: a gate that is about to end a run writes the verdict into this file first, and takes the file away only
  once the settler is done. so a gate that dies between the kill and the strike leaves a strike that the next one can write
  (`[i008]`: "never zero, never two")
- **rework**: clean — one file of the gate
- **confidence**: 95%, probed
- **where**: F149, F156; `[i007]`, `[i008]`; blueprint, contract 20
- **verdict**: best-guessed 2026-12-30, from a peer review
