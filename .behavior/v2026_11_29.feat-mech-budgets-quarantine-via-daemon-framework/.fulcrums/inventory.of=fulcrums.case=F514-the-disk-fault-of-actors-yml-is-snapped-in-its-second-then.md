---
disputes: ergo-contract-snapshots/i003/blocker.10
rework: clean
revoke: two-way
confidence: 95%
verdict: null
---
# F514: the disk fault of `actors.yml` has a snapshot, in the second `then` of [case10]

- **the fork:** a reviewer read the first `then` of [case10], which asserts by `toContain('EACCES')`, and says the variant has no snapshot. (a) add one; (b) see that one is there
- **taken:** (b). the second `then`, `it says what is wrong, and what binds meanwhile`, snaps the file, the line, the text with its path masked, and the `binds` line
- reachable: no. a drift of the headline or of `binds` turns that snapshot red
- rational: no. a second snapshot of the same fault would pin the same bytes
- relevant: no. the variant is pinned, with the path of the temp tree masked as `<tree>`
- baseless: no. read `getAllRolesOfTree.integration.test.ts` from the line `it says what is wrong` to its `toMatchSnapshot()`
- reckless: no. none
- orphaned: no. none, the fault has its snapshot
- **confidence:** 95%. the case needs a non-root user, and a root run throws before it snaps, as its comment says
- **where:** `src/domain.operations/actor/manifest/getAllRolesOfTree.integration.test.ts`
- **verdict:** null
