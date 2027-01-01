---
disputes: ergo-acceptance-journey-coverage/i001/nitpick.1
confidence: 90%
verdict: null
rework: clean
revoke: two-way
---
# the table of cases is the paved form of a unit suite

the reviewer asks that `asReleaseFromTarball404.test.ts` use given, when, then, and not a table of cases.

- reachable: no. the rule it cites says given, when, then is "recommended" for unit tests; another rule of this repo, `rule.prefer.data-driven`, names the table of cases as the form "especially" for unit tests of transformers, and this file tests a transformer
- rational: no. the two rules agree on a table for this grain, so a reader meets the form the repo paves, and a failure names the case by its `description`
- relevant: no. the promise of the suite, that each output names the release or none, is kept by the table; no line of the rule is broken
- baseless: no. the file was read: it is a pure transformer, a table of cases, each with a `description`
- reckless: no. a wrong dispute costs a rewrite of one small unit file, which the reviewer may name again
- orphaned: no. none, the concern asks for a form and leaves naught behind
