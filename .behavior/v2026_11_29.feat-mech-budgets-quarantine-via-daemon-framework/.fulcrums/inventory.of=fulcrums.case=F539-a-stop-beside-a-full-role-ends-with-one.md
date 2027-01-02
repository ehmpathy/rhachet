---
disputes: mech-test-intent/i002/nitpick.1
rework: clean
revoke: two-way
confidence: 80%
verdict: null
---
# F539: a stop while a role is full ends with 1, so the test asks only that it is not refused

- **the fork:** in [case8] of the socks suite, a stop before ten minutes is asserted by `not.toEqual(2)`. a reviewer wants `toEqual(0)`, since a crash would pass too.
  (a) 0; (b) 1; (c) what it is now: it is not refused
- **taken:** (c). the case is about a role that is full, so the plain stop hook of that role is turned away as well, and the dispatcher ends with 1 to say so. that is a word to the person, and no refusal. so 0 would be red
- reachable: no. 0 is not what this stop ends with. a crash of the notices would write its own words to stderr, and the later stop of the same case is snapped whole
- rational: yes. the role is full at each run of the case, since the case fills it
- relevant: no. the case promises that a stop is quiet about the event before ten minutes, and that is asserted by the text beside it
- baseless: no. read `bin/hooks.dispatch/verdicts.sh`, where a skipped rule gives 1, and the snapshot of [case8] [t0], which has that skipped line with "its role is full"
- reckless: no. it may be tightened to 1 at any time
- orphaned: no. none, the exit of a skipped stop hook is asserted in the suites of the dispatcher
- **confidence:** 80%. `toEqual(1)` would say more, and it was not tried here, as an acceptance suite runs on ci alone
- **where:** `blackbox/cli/roles.triggs.socks.acceptance.test.ts` [case8]
- **verdict:** null
