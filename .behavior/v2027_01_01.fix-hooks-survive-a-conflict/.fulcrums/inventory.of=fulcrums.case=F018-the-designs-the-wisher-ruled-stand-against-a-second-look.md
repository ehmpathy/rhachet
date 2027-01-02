---
rework: clean
revoke: two-way
disputes: enroll-impl-arch-defects/i004/nitpick.2
confidence: 85%
verdict: null
---
# F018 — the designs the wisher ruled stand against a second look

- **the fork**: reopen the `-merge` choice (F001), the door as its own file (F004), and the notice that ends at the add; or keep each as ruled, and name the residual in the fulcrum
- **taken**: keep each. F001 is ruled right, F004 ruled amended, and the notice ends when the clone adds the path (F006, ruled amended)
- **why**: each was ruled by the wisher after the reviewers' first look. a nitpick that asks a move of the same line (a table for the door's verbs, a glob derived from the layout ops, a notice that outlives the add, a root from the git toplevel) is a taste on a settled design. each has a test that fails on its drift: `[t21f]` on the verbs, `[t21h]` and the conflict test on the glob, `[t21h]` on the notice's end
- **reachable**: yes. each drift is possible
- **rational**: no. a test fails on each drift
- **relevant**: no. no line of the wish names the change asked
- baseless: no. checked `[t21f]`, `[t21h]`, `[t21j]` and `genRepoHooksGitattributes.conflict.integration.test.ts`: each fails on the drift named
- reckless: no. if wrong, one commit moves one line, and no contract changes
- orphaned: no. none, no repair is left for another repo
- **rework**: clean. none
- **revoke**: two-way
- **confidence**: 85%
- **where**: `bin/hooks.dispatch/door.sh`, `src/domain.operations/init/hooks/constants.ts`
- **verdict**: null
