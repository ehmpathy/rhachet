---
from: repo-rules/i001/blocker.2
repo: ehmpathy/rhachet
task: null
---
# what is owed

`getAllHooksOfUnenrolledRoles` reads the framework stop sweep, armed by a budget alone, as a leak of a role no clone is enrolled in. a resume with only the sweep and no `.this` link is refused at the spawn check.

🟡 this text will be public, and what is sent cannot be taken back. it names no private fact.

where · `src/domain.operations/enroll/getAllHooksOfUnenrolledRoles.ts` and its `[t1]` test, which pins the budget-armed sweep as a leak
why not here · pull 988 (`isHookOfRepoSweep`, `12b248db`) owns this file and this test; the director ruled that this pull ships without it
the shape of the repair · call `isHookOfRepoSweep` in the leak walk, flip `[t1]`, and flip case 3 of `enroll.unlinked-role-hooks.acceptance.test.ts` from a refusal (status 1) to a resume (status 0)
