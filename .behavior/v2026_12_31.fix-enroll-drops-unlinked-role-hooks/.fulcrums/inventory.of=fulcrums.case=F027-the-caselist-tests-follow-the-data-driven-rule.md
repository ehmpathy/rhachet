---
rework: clean
revoke: two-way
---
# F027 · the caselist unit tests follow the data-driven rule

- disputes: mech-given-when-then/i001/blocker.1, nitpick.1; ergo-acceptance-journey-coverage/i001/nitpick.1
- the fork: rewrite the two caselist suites as test-fns `given` / `when` / `then`, or keep the caselist loop the mechanic rule prefers for a transformer
- taken: keep it. the mechanic role prefers a data-driven caselist for the unit test of a transformer (`rule.prefer.data-driven`), and the suites nest their cases as `given` / `when` / `then` in their labels. the given-when-then rule requires the form of an integration test, and expects it of a unit test, so it is no blocker here
- reachable: yes
- rational: no. both rules are in force and both read true of the suites
- relevant: no. the test-fns form adds no coverage
- rework: clean, a rename of the wrappers
- revoke: two-way
- confidence: 70%
- orphaned: none
- verdict: null
