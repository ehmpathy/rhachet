---
rework: clean
revoke: two-way
---

# F368 — the gate reads and ends what an invocation left by itself, and other small points of its first slice

- **fork**: the blueprint has a leftover read by the settler, and the kill waits on it 1 s at most. that is a start of bun between the end of a skill and the end of what it left. the gate is there already, and can read `/proc` itself
- **taken**, each where the blueprint was silent or cost more:
  1. the gate reads each process left, by its program and the first word after it, writes one `left` line each into the invocation's file, and kills at once. the settler has those lines, so its record is the same. never the whole command line, since a secret may be in it
  2. a child of a sound skill often ends a few ms after it. so what is in the node has 100 ms to end by itself before it counts as left
  3. two more lines in that file: `unreached`, where no budget reaches the invocation, so a peer that finds it dead kills naught of it; and `unkept <key>`, a cap the kernel wouldn't take
  4. the actor of a clone is the one whose dir has that clone, `.agent/.actors/<actor>/clones/serial=<clone>`. so no brain's own env name is read
  5. `mech.gate limits` prints the gate's own figures, so a test compares them with contract 18 and none is parsed from its source
  6. exit 1 where it said `unable`, or could say naught
  7. more files than the blueprint's tree names, each with one job: `args.rs`, `text.rs`, `watch.rs`, `start.rs`, `sources.rs`, `admit.rs`, `hook.rs`
- **what it costs**: `getAllProcsOfCgroup` has no user in the gate's path, so it is for a keeper's box alone
- **confidence**: 92%. the 100 ms is a guess: too short names a sound child as left, which is a strike
- **where**: contracts 8 and 20, codepath a, the filediff tree; `native/src/`
- **verdict**: null
