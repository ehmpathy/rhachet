---
rework: clean
revoke: two-way
---
# F334 — no gate spends a skill's budget

- **amended by i041**:
  - what a keeper's run calls is in `<box>.calls/<run>/`, beside the box. so whoever ends that run, or shuts the box, ends it by the kernel too, budget or none. not taken: a rule by which its gate finds out, since F201 leaves a run with no budget alone
  - a `start` gate closes its own stdin and stdout once its run has them, since it may outlive its caller
- **amended by i040**: where the gate goes is one node for all of them, `rhachet.gates/`, beside `rhachet.clones/`. below its caller's run, the kill of that caller ended the gate too, so what was called was on record as `lost`, with no cost, by whichever gate came next
  - `<run>/gate/` and `<box>.aide/` are both gone, and with them the exception in "did a run leave a process"
  - the callee's **run** stays below its caller's, so one kill ends both. its gate then says `interrupted`, budget or none
  - a callee's node is taken away by its own gate, once its figures are read, never by its caller's
  - what gates use is in no role's sum any more, so a compile never fills one. no cap is on them: each fork of theirs has a clock
- **fork**: a skill calls another. that one's gate began in its caller's `own/`, and so did the settler, the compile, and the rest that it forks. they were spent from the caller's ram and tasks
  - (a) leave it there, and add what they use to each cap: a figure to guess
  - (b) each child of the gate leaves by itself: a rule per child, and the next child forgets it
  - (c) the gate leaves first of all, before it forks aught: from `own/` to the `gate/` beside it, from a keeper's box to its `<box>.aide/`
- **taken**: (c). its own path says where to, so no file is read first. it takes the place of three cases: a gate whose caller is in a box, one whose run isn't below its caller's, and one whose run is in a box. the last moves on once more, to that `<box>.aide/`
- **probed**, `rhx mech.gate.leave.probe`, 2026-12-30, kernel 6.8, load 8: the move takes 0.1 ms at the median of 60, 22 ms at the slowest. a bun of ours takes 36 to 74 MiB and 12 tasks
- **the rung**: constrain, by one rule in place of three
- **what it costs**: one node for the whole box. `rhx` itself stays in `own/`, as any child of a skill does: it is there each time, so `cost` has it
- **amends**: F134, F314, F331
- **confidence**: 94%
- **where**: blueprint, "the tree of nodes", codepath a; `[i006]`, usecase 11
- **verdict**: null
