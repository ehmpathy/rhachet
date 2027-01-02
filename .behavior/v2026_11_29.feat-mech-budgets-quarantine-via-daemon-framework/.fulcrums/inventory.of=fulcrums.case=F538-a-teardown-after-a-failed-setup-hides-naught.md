---
disputes: mech-given-when-then/i002/nitpick.8
rework: clean
revoke: two-way
confidence: 80%
verdict: null
---
# F538: a teardown that fails after a failed setup hides naught

- **the fork:** nine suites set a `const` in `useBeforeAll` and read it in `afterAll`. where the setup fails, the teardown fails too, and a reviewer fears that it hides the setup's own error.
  (a) a guard in each teardown; (b) leave them
- **taken:** (b)
- reachable: no. jest reports both, the setup's error first. one of a `beforeAll` goes to each test of its block; one of an `afterAll` goes to the list of unhandled errors, and the report appends that list after the rest
- rational: yes. a setup does fail at times, as on a box with no room
- relevant: no. the rules cited ask that no error be hidden, and none is
- baseless: no. read `jest-circus` 30.2.0, `build/jestAdapterInit.js`, lines 1294 to 1297 and 1958 to 1963
- reckless: no. a guard may be added to any one of them at any time
- orphaned: no. none, some ninety suites of this repo have the same form, and it costs them naught
- **confidence:** 80%. the second error is noise a reader must pass over
- **where:** the nine suites the concern names
- **verdict:** null
