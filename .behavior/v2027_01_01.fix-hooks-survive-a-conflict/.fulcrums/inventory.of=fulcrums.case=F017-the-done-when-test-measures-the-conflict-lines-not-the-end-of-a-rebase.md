---
rework: dirty
revoke: two-way
disputes: enroll-impl-behavior-intent/i004/blocker.4
confidence: 70%
verdict: null
---
# F017 — the done-when test measures the conflict lines, and not the end of a rebase

- **the fork**: extend the done-when test to run init, add the path and `continue` on a real rebase, and check the result has the rules of both upgrades; or keep it to the promise of the wish: no conflict lines land in a generated file, and the settings parse
- **taken**: the second. the test is red without the block and green with it, for a rebase, a merge, a stash pop and `checkout -m`. the wisher's done-when names that measure, and the vision's case 1 names the later steps as the clone's own acts
- **why**: the end of a rebase is the work of the supplier's skills (`continue`), which this repo does not own and its tests do not run. a test of the whole path would need those skills linked in a temp repo, and the rules of both upgrades are one rewrite by init from the roles, which `[case12]` and `[case21]` to `[case24]` already measure
- **reachable**: yes. the last steps are unmeasured in one test
- **rational**: no. each step is measured where this repo owns it, and the steps compose by files
- **relevant**: yes. the vision's case 1 names init, add and `continue` as its end; the measure of the promise stops at the conflict lines
- baseless: no. checked `genRepoHooksGitattributes.conflict.integration.test.ts`, `[case12]`, `[case21]` to `[case24]`: each step has a test
- reckless: no. if wrong, a step between the tests fails in a repo, and the clone meets a refusal the door names
- orphaned: no. none, no repair is left for another repo
- **rework**: dirty. a test that links the supplier role into a temp repo would lean on its version
- **revoke**: two-way
- **confidence**: 70%. a reviewer may weigh an end to end run above the sum of the steps
- **where**: `src/domain.operations/init/hooks/genRepoHooksGitattributes.conflict.integration.test.ts`
- **verdict**: null
