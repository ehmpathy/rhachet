---
disputes: enroll-impl-arch-defects/i004/nitpick.8
confidence: 90%
verdict: null
rework: clean
revoke: two-way
---
# F016: the release is read twice, by the one extractor

## .the fork

- **concede** — carry the parsed release with the kind
- **dispute** — one owner, `asReleaseFromTarball404`, reads it in both places; a change of the kind contract costs more than it saves

## .taken

dispute. the classifier and the error builder call the one extractor on the same text, so they cannot disagree. the reviewer says the contract change "is probably not worth it". the null path is the one shape that keeps the error uniform, and its test pins that.

## .the three tests

- reachable: no. the two reads of one text return one answer
- rational: no. a second parse costs a regex on a short tail
- relevant: yes, in the letter; F005 set the kind as a plain word on purpose

## .the rest

- baseless: no. i read both call sites
- reckless: no. the change can follow later; two-way
- orphaned: no. none, no work is left behind
