---
disputes: mech-given-when-then/i002/nitpick.21
rework: clean
revoke: two-way
confidence: 65%
verdict: null
---
# F537: the unit suites of `manifest` and `sync` stay a case list

- **the fork:** ten unit suites of `mech/manifest` and `mech/sync` are a `describe`, a `TEST_CASES` list, and one `test`. a reviewer wants `given` / `when` / `then`.
  (a) convert the ten; (b) keep the list, as F478 does
- **taken:** (b). it is the question of F478, asked of the same kind of suite in a later round, and no new ground came with it
- reachable: yes. none of the ten has a `given`
- rational: yes. it is so in each, by choice
- relevant: no. `rule.prefer.data-driven` shows this very shape for a unit test of a transformer, and the short form of `rule.require.given-when-then` requires its own for integration suites alone
- baseless: no. checked both rule texts, and that each of the ten is a `*.test.ts` of a pure function that reads no disk
- reckless: no. a later move of one suite is local
- orphaned: no. none, each case has a name and an assertion
- **confidence:** 65%, as F478: the long form of the rule says expected for a unit suite
- **where:** `src/domain.operations/mech/{manifest,sync}/*.test.ts`
- **verdict:** null
