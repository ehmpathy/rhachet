---
disputes: ergo-snapshot-visual-blemishes/i003/blocker.6
rework: clean
revoke: two-way
confidence: 95%
verdict: null
---
# F523: the `--mechs` refusal names the word, and its json has the flag

- **the fork:** a reviewer reads `--mechs has no kind named -hook,crons` in `asMechKindsOfFlag.test.ts.snap`, and claims that the head names the whole flag, where the code names the word that is none.
  (a) change the code or the snapshot so that the head names one word; (b) keep both as they are
- **taken:** (b). the snapshot reads `✋ ConstraintError: --mechs has no kind named -hook`, and the whole flag `-hook,crons` is the value of the `mechs` field in the json below it. `unknown.join(', ')` is of the words that are none, and `crons` is not one
- **why not (a):** the snapshot has the word that the code names already. there is no change to make
- reachable: no. the head never names the whole flag, for `unknown` has the words that fail alone
- rational: no. the snapshot and the code agree, and the test passes
- relevant: no. the claim is of a snapshot line that is not in the file
- baseless: no. the line the review quotes, `named -hook,crons`, is not in the snapshot. checked `asMechKindsOfFlag.ts:36` and `asMechKindsOfFlag.test.ts.snap:12`
- reckless: no. a reread of the snapshot shows it
- orphaned: no. none, the code and the snapshot are left as they are
- **confidence:** 95%. the one doubt is a reader who takes the `mechs` field for the head
- **where:** `src/domain.operations/mech/sync/asMechKindsOfFlag.ts`, `src/domain.operations/mech/sync/__snapshots__/asMechKindsOfFlag.test.ts.snap`
- **verdict:** null
