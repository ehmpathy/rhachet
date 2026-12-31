---
rework: clean
revoke: two-way
---

# F377: what goes with a worktree that is gone, and what a slice says

- **the fork:** an init takes away the nodes, the runtime dir, and the slices of a worktree that is no more. contracts 14 and 20 are silent on a few cases of that.
- **taken:**
  - a gone worktree with a keeper's box is left whole, `why: 'box'`: whoever shuts keepers comes first (phase 7)
  - its dead invocations that were never settled go with its dir, with no `lost` record
  - a dir that has no `tree` file yet is let be: it may be one that is half made
  - a slice's drop-in always says `CPUWeight=100`. without a word of cpu, systemd leaves a lifted quota in the kernel
  - `Tree=` percent-encodes `%`, a backslash, and a line break, since systemd reads those as its own
- **least sure:** the second one, 75%: those records are lost to the statistics. a settler can't write them by then, as its worktree's files are gone.
- **confidence:** 88%
- **where:** `delMechTreesOfGone.ts`, `asMechSliceText.ts`, `asMechTreeLine.ts`; contracts 14 and 20
- **verdict:** null
