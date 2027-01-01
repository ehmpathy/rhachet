---
disputes: ergo-snapshot-visual-blemishes/i003/blocker.4
rework: clean
revoke: two-way
confidence: 85%
verdict: null
---
# F521: a quote has its frame, and the frame is bare

- **the fork:** in `roles.mech.walks.acceptance.test.ts.snap`, the `what it wrote` block of `rhx roles mech ledger --invocation <slug>` has a bare `├─` at its top and a bare `└─` at its end. a reviewer wants them trimmed.
  (a) drop the two ends of the frame from a quote; (b) keep the frame as `asTreeNodeLines` draws it
- **taken:** (b). the two bare ends, and the `│` after the first and before the last, are the frame of a quote, drawn by `asTreeNodeLines` for each quote of the tree. the words of the skill sit between them, as it wrote them, and none of the blank lines is one of its own
- **why not (a):** a quote must show where it begins and ends, or a line of the skill that is blank or starts with `├─` reads as a line of the tree. the frame is the one sign that the words are not ours
- reachable: yes. any ledger call for one that wrote words
- rational: no. a frame that is drawn the same each time is read as a frame, and no word is hid by it
- relevant: no. the frame is the tree's own form, pinned by `asTreeNodeLines.test.ts` ("frames a quote, as it is, below whatever it is of"), and no promise of this wish is in it
- baseless: no. checked `asTreeNodeLines.ts:23`, `invokeRolesMechLedger.ts:123`, and the snapshot, where the skill wrote one line and the rest is frame
- reckless: no. a frame of another form is one function, and a resnap
- orphaned: no. none, the frame is named here
- **confidence:** 85%. a reviewer may still read the ends as noise at a first look
- **where:** `src/utils/asTreeNodeLines.ts`, `blackbox/cli/__snapshots__/roles.mech.walks.acceptance.test.ts.snap`
- **verdict:** null
