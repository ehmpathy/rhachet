---
rework: clean
revoke: two-way
---
# F032 · the drop trees print as peers, and their snapshots slice the tree

- disputes: ergo-snapshot-visual-blemishes/i002/nitpick.1, nitpick.2
- the fork: add a blank line between two drop trees and snap the whole masked stderr of each case, or keep the trees as peers of one receipt set and snap the tree
- taken: keep it. the two trees are the two halves of one drop, and the extant receipts of the enroll (`ℹ` lines) print back to back with no blank line; a blank line sits only before the clone summary. the case 3 and 4 snapshots pin the whole stderr, and the tree snapshots pin the part the drop owns, so the noise of the run (serials, paths of the box, the clone summary) stays out of the tree cases, as case 5 also asserts their order
- reachable: yes
- rational: no. no human loses a fact from either
- relevant: no. no line of the wish asks for either
- rework: clean, a blank line at two call sites and a move of four snapshots
- revoke: two-way
- confidence: 65%
- orphaned: none
- verdict: null
