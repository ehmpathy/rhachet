---
disputes: behavior-experience-coverage/i001/nitpick.10
rework: clean
revoke: two-way
confidence: 75%
verdict: null
---
# F494: two verbs of main changed beside the wish

- **the fork:** `rhx readme --skill` is gone, and `rhx list --role` names the solid and the rigid skills. neither is an experience of a mech budget.
  (a) put both in the experience catalog of this wish; (b) leave the catalog as it is, and say both changes in the pull's text
- **taken:** (b). the two came with the v0 stitcher's end (F337), and each has its own integration test
- reachable: yes. a person may type either verb
- rational: yes. `rhx list` is in use
- relevant: no. the catalog lists what a person meets of a budget, a strike, or a quarantine, and a discovery outside the wish is flagged to its wisher, never fit in by force
- baseless: no. checked `invokeList.ts` and `invokeReadme.ts` against `origin/main`, and their two tests
- reckless: no. to add two lines to a catalog later costs naught
- orphaned: no. none, both are pinned by tests, and told in the pull's text
- **confidence:** 75%. low, since the change of `readme` takes an option away, which its wisher may want in a pull of its own
- **where:** `src/contract/cli/invokeList.ts`, `src/contract/cli/invokeReadme.ts`
- **verdict:** null
