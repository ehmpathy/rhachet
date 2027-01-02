# F149 — a locked file says which runs still have a gate

- **fork**: a gate that is ended by `kill -9` leaves a node with processes in it. so does a run with no budget that left a
  process alive and ended in order. the first must be ended and recorded `lost`; the second must be left alone. how does the
  next gate tell them apart? (a) by the gate's pid in the node's name; (b) by a file per run, locked by its gate
- **taken**: (b). the gate writes one line as it starts, in the user's runtime dir, and keeps a lock on it until it ends. no
  lock on the file means the gate died. no file means the run ended in order
- **why not (a)**: a pid says that a gate is gone, never whether it ended in order; and a pid gets used again
- **what follows**
  - the line carries the skill, the trigg, the call, the clone, and the start, so the `lost` record is whole. the node alone
    could not say on which trigg it ran
  - it costs one small write to memory per run; the runtime dir is no disk
- **rework**: clean — one file per run
- **confidence**: 85%. the lock's release at `kill -9` is probed (F133); the write's cost is not
- **where**: F70; `[i003]`, `[i007]`, `[i013]`; the blueprint, contract 9
- **verdict**: best-guessed 2026-12-29
