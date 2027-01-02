---
disputes: ergo-acceptance-journey-coverage/i003/blocker.2 and blocker.4
rework: clean
revoke: two-way
confidence: 78%
verdict: null
---
# F516: a text is snapped once, and an exact json needs no copy

- **the fork:** the suites `hooks.dispatch.mech.guards.acceptance` ([case2]–[case4], [case7]) and `hooks.dispatch.mech.acceptance` (the json of [case4], the allowed and skip calls, the repo cap of [case1] [t6], [case6], [case7], [case8]) prove some of their cases by an exit, a count, a piece of text, or an exact equal. a reviewer wants a snapshot beside each.
  (a) a snapshot at each assert; (b) a snapshot for each text a caller reads once, and an exact assert where the whole value is asked
- **taken:** (b). the guards [case2]–[case4] run a package's guard away and back, and what they tell is an exit and the word of a fixture guard (`no swim today`), which is no text of rhachet's. [case7] tells a count of acts in a file, and no text at all. in `hooks.dispatch.mech.acceptance` the json of [case4] is compared whole (`toEqual(asDecision(decision))`), which is the bytes claude reads, and a snapshot of it would be the same bytes twice. the denials, the third strike, the quarantine, the stops and the older-form refusals are snapped there ([case1] [t0], [t1], [t3], [t4]; [case5]–[case9]), and the refusals of the guards suite ([case1], [case5], [case6], [case8])
- reachable: yes. a reword of a denial reaches a caller
- rational: no. a reword of one denial turns the snapshots of that denial red, and the repo cap of [case1] [t6] prints the same denial as [t3] and [t4], with one more wall in it
- relevant: no. `rule.require.contract-snapshot-exhaustiveness` asks each variant a caller reads. a variant that is a fixture's word, a count, or an exact value has its proof already
- baseless: no. checked both suites for each `toMatchSnapshot`, and the asserts of the cases named
- reckless: no. a snapshot can be added to a case at any time
- orphaned: no. none, no text of rhachet's is left unsnapped by this
- **confidence:** 78%. low, since [case1] [t6] and [case8] [t1]–[t4] have the wall and the streams as pieces of text, not snapped
- **where:** `blackbox/cli/hooks.dispatch.mech.guards.acceptance.test.ts`, `blackbox/cli/hooks.dispatch.mech.acceptance.test.ts`
- **verdict:** null
