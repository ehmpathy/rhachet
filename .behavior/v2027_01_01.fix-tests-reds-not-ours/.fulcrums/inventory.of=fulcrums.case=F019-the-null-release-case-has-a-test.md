---
disputes: enroll-impl-behavior-intent/i005/nitpick.3
confidence: 95%
verdict: null
rework: clean
revoke: two-way
---
# the null release case has a test

the reviewer says a test for the global output with no tarball line would be cheap.

- reachable: no. the test is there: `asNpmInstallFailureError.test.ts`, `[t1] the kind arrives with output that names no release`, which asserts the header `a release is published, and npm does not serve its file yet` and a null `release`
- rational: no. a claim of an absent test is a claim that a read of the file settles
- relevant: no. the header of a null release is the behavior named, and it is pinned
- baseless: no. the test was read in the file at that title
- reckless: no. a wrong dispute here costs one test that the reviewer may name
- orphaned: no. none, the concern asks for a test that is extant
