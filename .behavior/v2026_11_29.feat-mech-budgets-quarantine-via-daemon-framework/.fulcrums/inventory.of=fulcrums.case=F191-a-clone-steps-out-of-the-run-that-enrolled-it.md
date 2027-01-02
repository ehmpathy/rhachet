# F191 — a clone steps out of the run that enrolled it

- **amended by**: F212, an enroll from a run with a disk key exits 2
- **fork**: a skill under budget runs `rhx enroll --async`. its host starts a session of its own, but stays in the skill's node. what becomes of it
  as the skill ends?
  - (a) it counts as left behind: the clone is ended, and the skill struck
  - (b) the gate knows a clone by sight, and lets it be: the clone still lives under that skill's ram and depth
  - (c) the host's first act is to leave the node
- **taken**: (c), by `setProcOutOfCgroup`, the one the keyrack daemon has (F147), into `rhachet.clones/`, before it prints its address
- an enroll with a terminal is waited on, so it ends with its caller, as any child does
- **the rung**: reuse
- **amends**: `[i010]`, which now names a clone beside the keyrack daemon
- **rework**: clean · **revoke**: two-way
- **confidence**: 88%. the act itself is probed for a daemon; for a clone's host it is not
- **where**: blueprint, contract 11, the node tree, and the test `gate.clone`
- **verdict**: best-guessed 2026-12-30, from a peer review
