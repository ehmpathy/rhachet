---
rework: clean
revoke: two-way
---
# F025 · the spawn cwd is the repo root at the call site

- disputes: ergo-contract-snapshots/i001/nitpick.2
- the fork: find the git root for the containment check, or take the cwd as the repo root
- taken: take it. the guard is taken as it lies from #942 (`cf0b3aef`), and its one call site passes the repo root; the same value locates the dispatcher manifest paths of the guard. a change to that contract is #988's, which mends the spawn check
- reachable: no. `rhx enroll` runs at the root of the repo it enrolls
- rational: no
- relevant: no. the wish says to take the change as it lies
- rework: clean, one call
- revoke: two-way
- confidence: 70%
- orphaned: none
- verdict: null
