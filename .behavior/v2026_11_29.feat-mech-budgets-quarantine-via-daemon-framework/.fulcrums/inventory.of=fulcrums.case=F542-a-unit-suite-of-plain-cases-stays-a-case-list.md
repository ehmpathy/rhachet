---
disputes: mech-given-when-then/i003/nitpick.1,12,26,29,30,31,33
rework: clean
revoke: two-way
confidence: 75%
verdict: null
---
# F542: a unit suite of plain cases stays a case list

- **the fork:** seven nitpicks ask that a unit suite of describe/test cases be given/when/then from test-fns.
  (a) rewrite each of the suites as given/when/then; (b) leave each as a list of cases
- **taken:** (b). the repo's own `rule.prefer.data-driven` allows a list of cases for a unit, and the given/when/then rule says it is required for integration and expected for a unit. each case in these suites has a name, one input, and one expected output
- reachable: no. a case of a list is red by its own name, and names its input
- rational: no. a rewrite of seven suites moves no proof
- relevant: no. the rule is written for an integration suite first
- baseless: no. checked `rule.prefer.data-driven` and `rule.require.given-when-then`
- reckless: no. a suite can be rewritten at any time
- orphaned: no. none, each case is a test
- **confidence:** 75%. low, since the rule says `expected`, and a reader may ask for it
- **where:** the unit suites named by the nitpicks
- **verdict:** null
