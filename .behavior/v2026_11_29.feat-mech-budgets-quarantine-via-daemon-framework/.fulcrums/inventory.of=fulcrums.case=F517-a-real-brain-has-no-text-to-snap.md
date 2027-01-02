---
disputes: ergo-acceptance-journey-coverage/i003/blocker.3
rework: clean
revoke: two-way
confidence: 85%
verdict: null
---
# F517: a real brain has no text to snap

- **the fork:** `hooks.dispatch.mech.realbrain.acceptance.test.ts` runs a real haiku against our dispatcher, and has no snapshot. a reviewer wants one of each output, masked.
  (a) mask the reply of the brain and snap what is left; (b) prove what the brain does with the dispatcher by asserts, and leave each text of the dispatcher to the suites that read it
- **taken:** (b). the suite's own docblock says it: each other suite reads what the dispatcher prints, and this one shows that a brain obeys it. the reply is the brain's, and differs at each run. a mask that hides it leaves the words of our own, which `hooks.dispatch.mech.acceptance` snaps for the deny, the stop refusal, the quarantine, and the json. the asserts here are what only a brain can show: the reason of a guard is in its reply, a stop's one json is read, a `-p` clone is silent
- reachable: no. the dispatcher's text cannot drift in this suite unless a snapshot of the other suite turns red first
- rational: no. a snapshot of a brain's reply is red at the next run, or masked to empty
- relevant: no. the rule asks a snapshot of what a caller reads of rhachet, and the brain's reply is not that. the suite is a named-flag one (`describeBrainLiveOnDemand`), run by `test.acceptance.brainlive`, so a snapshot here is also never written by a run of ci
- baseless: no. checked the docblock at lines 92 to 96, the asserts of [case1], and the snapshots of `hooks.dispatch.mech.acceptance.test.ts`
- reckless: no. a case more is a few lines, if a text is ever found that only a live brain prints
- orphaned: no. none, each text of the dispatcher has its snapshot
- **confidence:** 85%
- **where:** `blackbox/cli/hooks.dispatch.mech.realbrain.acceptance.test.ts`
- **verdict:** null
