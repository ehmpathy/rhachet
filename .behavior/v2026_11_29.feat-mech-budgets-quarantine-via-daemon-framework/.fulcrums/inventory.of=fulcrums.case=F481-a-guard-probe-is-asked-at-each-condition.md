---
conceded: ergo-acceptance-journey-coverage/i001/blocker.6, in part
rework: clean
revoke: two-way
confidence: 70%
verdict: null
---
# F481: a guard probe is asked at each condition

- **the fork:** `rule.forbid.redundant-expensive-operations` bars the same call in adjacent `then` blocks. case 7 of `roles.mech.lifts.acceptance.test.ts` calls `expectGuarded()` three times.
  (a) call it once in a `useThen`, and read the answer in each `then`; (b) keep the three calls
- **taken:** (b) for `expectGuarded`. the other half of the concern, the walk of `/proc` in `getAllMechNoticesOfProcsLeft.integration.test.ts`, is repaired: one `useThen` in [t0]
- **why not (a):** each call asks the guard of a different condition of the tree. one is before the `mech.yml` is broken (in the `useBeforeAll` of [t3]), one is after it is broken and `init` ran (`its guard denies as before`), one is after a clone is enrolled. one answer would prove only the first
- reachable: yes. the three calls run
- rational: no. each call answers a different condition, so none is redundant
- relevant: no. the rule is for a repeated call on one condition
- baseless: no. checked `blackbox/cli/roles.mech.lifts.acceptance.test.ts` at `expectGuarded` (line 669) and its three calls (lines 722, 733, 749), with the write of the broken `mech.yml` between the first and the second (line 723), and the enroll before the third (line 745)
- reckless: no. to share one answer later is one `useThen`, and the proof of the later conditions would go
- orphaned: no. none, each condition is still probed
- **confidence:** 70%. the three calls differ in time. low, since the calls at lines 733 and 749 are in `then` blocks one apart, and the rule may be read as a bar on any repeat of one helper
- **where:** `blackbox/cli/roles.mech.lifts.acceptance.test.ts` [case7][t3]
- **verdict:** null
