---
rework: clean
revoke: two-way
---
# F011 · the repo-relative path of one file is one expression

- disputes: mech-decode-friction/i002/nitpick.1
- the fork: extract `relative(repoPath, join(brainDir, filename))` into a named transformer, or leave the one expression at its two seats
- taken: leave it. each seat names one file by the two calls that the reader of a path already knows; the reviewer calls the concern milder than a blocker
- reachable: yes. a reader traces two path calls
- rational: no. the two calls read as one phrase, a path of a file relative to the repo, and every peer call of the file is of the same kind
- relevant: no. a single `join` and `relative` are extant convention in the file, as the review says
- rework: clean
- revoke: two-way
- confidence: 75%
- orphaned: none
- verdict: null
