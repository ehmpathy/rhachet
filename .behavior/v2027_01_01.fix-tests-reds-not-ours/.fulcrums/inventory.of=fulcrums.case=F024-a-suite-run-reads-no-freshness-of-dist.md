---
disputes: behavior-experience-coverage/i001/nitpick.2
confidence: 92%
verdict: null
rework: clean
revoke: two-way
---
# a suite run reads no freshness of dist

the reviewer asks for a demo of a suite run on a stale `dist/`, and says a regression that builds whenever stale would slip through.

- reachable: no. the skip is keyed on `JEST_WORKER_ID` alone; the skill never reads the freshness of `dist/` on that branch, so no stale tree can change its outcome; a regression that reads freshness there would be a new branch, and `[case5]` still reddens if any build runs under a worker id
- rational: no. `[case5]` runs the skill with `JEST_WORKER_ID` set and asserts the skip line; a build, stale or not, would print its own `build` branch and break the snapshot
- relevant: no. the cell C.4 is itemized on purpose: its outcome equals C.3 by construction, and the catalog says so
- baseless: no. the branch in `test.acceptance.credfree.sh` was read
- reckless: no. a wrong dispute costs one test of a stale tree, which the reviewer may name again
- orphaned: no. none, the catalog line of C.4 already says why it has no demo
