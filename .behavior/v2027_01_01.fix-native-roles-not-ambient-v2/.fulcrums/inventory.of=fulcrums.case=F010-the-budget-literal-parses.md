---
rework: clean
revoke: two-way
disputes: mech-external-contracts/r003/nitpick.2
confidence: 92%
verdict: null
---
# the budget literal `5_000` parses

- claim of the reviewer: `tokens: 5_000` may parse as a string.
- taken: dispute. the extant `BOOT_YML_BUDGETED` in `getAllRepoThisRolesWithHooks.integration.test.ts` uses the same literal, and `rhx init` prints `budget.tokens: 5_000`.
- reachable: no. the extant fixture parses the same literal in a green run.
- rational: no. the chance is near zero, since the init stdout prints it as a budget.
- relevant: no. no promise of this change rests on the literal form.
- baseless: no. the extant fixture and the init stdout were read.
- reckless: no. a wrong call makes one fixture literal change, and no data is lost.
- orphaned: no. none, the dispute leaves no work behind.
- rework, clean: one literal.
- revoke, two-way.
- confidence 92%: one run of the tier in ci confirms it.
