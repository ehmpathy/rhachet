---
disputes: mech-given-when-then/i003/nitpick.5,6,8,9,10,11,13,15,16,17,18,21,24,25,27,28,37,40
rework: clean
revoke: two-way
confidence: 65%
verdict: null
---
# F543: a fixture or an act in a `then` or a `given` is one run of its own

- **the fork:** eighteen nitpicks ask that a fixture be hoisted from a `then` to its `given`, or an act from a `given` to its `when`, or that each given of a whole file have a label, or that a teardown be once.
  (a) move each; (b) leave each where it is, as it is a single run that no second `then` reads
- **taken:** (b). in each of these a fixture or an act is used by one `then` alone, so a hoist moves a line and proves no more. the blockers of the same rule, which a second `then` or a second run would repeat, are repaired
- reachable: no. a red in such a `then` names its test, and its scene is in the same block
- rational: no. a move of about forty places, in a dozen suites, for no new red
- relevant: no. the rule asks that the scene be clear, and here it is
- baseless: no. checked the suites of the list: each fixture has one reader
- reckless: no. a hoist can be done at any time
- orphaned: no. none, each suite has its test
- **confidence:** 65%. low, since the rule is plain that a `given` makes the scene
- **where:** the suites named by the nitpicks
- **verdict:** null
