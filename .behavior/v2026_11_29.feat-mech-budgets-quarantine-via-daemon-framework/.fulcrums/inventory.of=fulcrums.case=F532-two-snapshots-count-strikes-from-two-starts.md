---
disputes: ergo-snapshot-visual-blemishes/i002/nitpick.13
rework: clean
revoke: two-way
confidence: 80%
verdict: null
---
# F532: two snapshots count strikes from two starts

- **the fork:** in `hooks.dispatch.mech.guards`, the breach of `here` reads `strike = 2 of 3`, and the same breach in a fresh worktree reads `1 of 3`.
  (a) give `here` a repo of its own, so both read `1 of 3`; (b) keep the one repo
- **taken:** (b). `[t0]` breaks the same budget in that repo a moment before, so 2 is the true count. that a strike is counted over an edit of the call is a fact worth a snapshot
- **why not (a):** it costs one more repo with a real init, in a suite that is long already, to have two figures look alike
- reachable: yes. to whoever reads the two side by side
- rational: no. each figure is right, and the title of each says where it ran
- relevant: no. no reader of the cli meets the two: they are two snapshots of a test
- baseless: no. checked `hooks.dispatch.mech.guards.acceptance.test.ts:211` (the first break) and `:304` (the second), and the snapshot at lines 37 and 93
- reckless: no. a fixture can change at any later time
- orphaned: no. none, naught is left to do
- **confidence:** 80%
- **where:** `blackbox/cli/hooks.dispatch.mech.guards.acceptance.test.ts`
- **verdict:** null
