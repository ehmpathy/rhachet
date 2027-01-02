---
disputes: ergo-snapshot-visual-blemishes/i003/blocker.5
rework: clean
revoke: two-way
confidence: 75%
verdict: null
---
# F522: the two blanks of an upgrade are the seam that F528 names

- **the fork:** in `init.mechs.upgrade.acceptance.test.ts.snap` [case1][t4], two blank lines part `📚 roles linked anew` from `🔧 init 1 role(s)...`. a reviewer wants one.
  (a) have `syncAndReportLinkedRolesAnew` or `initRolesFromPackages` leave its blank out; (b) keep both
- **taken:** (b), as F528 took it for the mods block. `syncAndReportLinkedRolesAnew` ends its block with a blank, and `initRolesFromPackages` of main opens with its own. they meet where the layout step says none
- **why not (a):** the blank that opens the step is on main, in each output of `init --roles`. to drop it reflows all of them, and to drop the other glues the linked block to what comes next on every other path
- reachable: yes. an upgrade that bumps a version and has no layout news
- rational: no. one more blank line hides no word, and misleads no one
- relevant: no. the seam is between a step of main and a report of this wish, and no promise of it has the gap. F528 is the same fact at another snapshot
- baseless: no. checked `syncAndReportLinkedRolesAnew.ts`, `initRolesFromPackages.ts`, and the snapshot
- reckless: no. a blank line can go at any later time, with a resnap
- orphaned: no. none, the seam is named in F528
- **confidence:** 75%. it is a true blemish, of small harm
- **where:** `src/domain.operations/init/roles/link/syncAndReportLinkedRolesAnew.ts`, `blackbox/cli/__snapshots__/init.mechs.upgrade.acceptance.test.ts.snap`
- **verdict:** null
