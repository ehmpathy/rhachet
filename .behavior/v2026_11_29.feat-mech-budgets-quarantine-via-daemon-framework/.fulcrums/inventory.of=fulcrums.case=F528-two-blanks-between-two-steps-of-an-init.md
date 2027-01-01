---
disputes: ergo-snapshot-visual-blemishes/i002/blocker.18
rework: clean
revoke: two-way
confidence: 75%
verdict: null
---
# F528: two blank lines between two steps of an init

- **the fork:** in `mods.walk.integration.test.ts.snap`, two blank lines part the mods block from `🔧 init roles (incremental)`, where its peers have one.
  (a) have one of the two steps leave its blank out; (b) keep both
- **taken:** (b). each step prints a whole block: `syncAndReportLinkedRolesAnew` ends with a blank, and `setIncrementalRoles` of main opens with one. they meet only where mods are told first
- **why not (a):** the blank that opens the step is on main, in each output of `init --roles`. to drop it reflows all of them, and to drop the other glues the mods block to what comes next on every other path
- reachable: yes. an `init --roles` in a repo with mods
- rational: no. one more blank line between two steps hides no word, and misleads no one
- relevant: no. the seam is between a step of main and a report of mods, and no promise of this wish has it
- baseless: no. checked `syncAndReportLinkedRolesAnew.ts:42`, `initRolesFromPackages.ts:46`, and the snapshot
- reckless: no. a blank line can go at any later time, with a resnap
- orphaned: no. none, the seam is named here
- **confidence:** 75%. it is a true blemish, of small harm
- **where:** `src/domain.operations/init/roles/link/syncAndReportLinkedRolesAnew.ts`, `.agent/repo=.this/role=any/skills/__snapshots__/mods.walk.integration.test.ts.snap`
- **verdict:** null
