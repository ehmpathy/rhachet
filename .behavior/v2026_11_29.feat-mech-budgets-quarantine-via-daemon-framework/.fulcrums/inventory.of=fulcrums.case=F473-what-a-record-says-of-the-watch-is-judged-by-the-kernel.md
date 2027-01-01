---
disputes: arch-hazards-behavior/i004/nitpick.2
rework: clean
revoke: two-way
confidence: 85%
verdict: null
---
# F473: what a record says of the watch is judged by the kernel

- **the fork:** `gate.net` checks that the overhead in the records is near what the kernel counted of the watch. drop that check, since a slow box could fail it, or leave it?
- **taken:** leave it. a dispute
- reachable: yes. its bound is a third of the watch, or 15 ms of cpu per invocation, whichever is more
- rational: no. both sides grow with the box, and so does the bound. it was green on both of the last two whole runs of ci
- relevant: no. the criteria say that what the watch itself used is "read, never taken on trust", and no other check looks at whether the record is so. the one the concern would leave, `watchMs < bare`, says only that the watch is cheap
- baseless: no. the test was read, with its comment on the two parts that are in one count and not in the other
- orphaned: no. none, since no work is left behind
- **confidence:** 85%. if it is ever red on a box of a new kind, the two parts should be measured
- **where:** `gate.net.integration.test.ts`
- **verdict:** null
