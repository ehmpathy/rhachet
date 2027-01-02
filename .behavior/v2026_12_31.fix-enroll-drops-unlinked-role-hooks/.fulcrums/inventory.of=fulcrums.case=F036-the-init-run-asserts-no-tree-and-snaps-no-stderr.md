---
rework: clean
revoke: two-way
---
# F036 · the init run asserts no tree and snaps no stderr

- disputes: enroll-verif-snapshot-coverage/i004/nitpick.4
- the fork: snapshot the stderr of init in case 7, or assert that no drop tree prints
- taken: assert it. init writes no line of this change; its own stderr is pinned by the init suites, and a snapshot of it here would move each time init changes its text, with no relevance to the drop
- reachable: no. init does not drop
- rational: no
- relevant: no
- rework: clean
- revoke: two-way
- confidence: 75%
- orphaned: none
- verdict: null
