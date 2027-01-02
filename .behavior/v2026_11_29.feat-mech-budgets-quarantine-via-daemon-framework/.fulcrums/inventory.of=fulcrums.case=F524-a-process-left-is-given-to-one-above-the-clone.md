---
disputes: ergo-snapshot-visual-blemishes/i003/blocker.9
rework: clean
revoke: two-way
confidence: 90%
verdict: null
---
# F524: a process that a clone left is given to one above the clone

- **the fork:** `getAllCloneProcsLeft` reads the children of the ancestors above the clone root. a reviewer claims that it must read the root's descendants instead.
  (a) walk the subtree of the root; (b) read the children of those above it, as it does
- **taken:** (b). a process the clone is no parent of any more is one that lost its parent: it is given to a process above the clone, as the docblock says (`one that lost its parent is given to a process above the clone`). one that is still a child of the clone is a live child, and is the clone's own to end, not one it left
- **why not (a):** the descendants of the root are the clone's live work, and to name them would call each child of a shell at work a leak
- reachable: no. the fixture of `getAllCloneProcsLeft.integration.test.ts` leaves `sleep 301` by `nohup x &`, and the test names it
- rational: no. the test passes: the eldest of the family that was left is named with its command, and a peer clone finds none
- relevant: no. the doc of `CloneProcLeft` is "that the clone is no parent of any more", and the walk is that
- baseless: no. checked `getAllCloneProcsLeft.ts:38`, and ran `getAllCloneProcsLeft.integration.test.ts` with 4 of 4 green
- reckless: no. a walk of the subtree is a change of some lines, and it would turn the test red
- orphaned: no. none, the code is left as it is
- **confidence:** 90%. a reader of the code alone can take the slice for the wrong side of the line
- **where:** `src/domain.operations/clone/getAllCloneProcsLeft.ts`, `src/domain.operations/clone/getAllCloneProcsLeft.integration.test.ts`
- **verdict:** null
