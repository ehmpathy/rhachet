---
rework: clean
revoke: two-way
---
# F037 · the hint word follows the repo term rule

- disputes: enroll-verif-test-intent/i005/blocker.1
- the fork: revert the hint to its old word, or keep the word that the repo term rules allow
- taken: keep. the old word is a forbidden term of this repo (its term brief is `rule.forbid.term=row`, enforced by a write hook that refuses it in a file); a manifest entry is a rule, and a hint must name it as such. a revert would put a forbidden term back into a file this change already touches
- reachable: no. the refusal text is read by a human, and the change moves one word that names the entry in the same sense
- rational: no
- relevant: no. the wish asks for the drop, and the repo rules govern each word written into a file it touches
- rework: clean
- revoke: two-way
- confidence: 75%
- orphaned: none
- verdict: null
