---
disputes: ergo-friction-hazards/i001/nitpick.1
confidence: 90%
verdict: null
rework: clean
revoke: two-way
---
# F010: a packument 404 and a tarball 404 in one log

## .the fork

- **concede** — treat a packument 404 beside a tarball 404 as a second cause, and classify `unclassified`
- **dispute** — the mixed log has no path: a typo stops the install at the name lookup, before any file is fetched

## .taken

dispute. a package manager looks up every name, then fetches the files. a name that 404s on its packument fails the install at the lookup, so no tarball fetch follows in the same run.

## .the three tests

- reachable: no. no step leads from a typo'd name to a tarball fetch in one install
- rational: no. a count: no mixed log exists in the lines of run 53004349761, nor in the pnpm and npm fixtures of the suite
- relevant: yes, in that the classifier must not hide a typo; it does not, since a lone packument 404 stays `package-absent`

## .the rest

- baseless: no. the extractor reads the anchored banner; the classifier reads the tarball shape before `package-absent`, and the tests `[case8]` cover a lone packument 404 and a tarball 404 beside a second cause
- reckless: no. were i wrong, a human would read a retry hint for a typo once; two-way, and the output tail names the url
- orphaned: no. none, the extant tests cover both sides of the edge

## .rework

clean.

## .revoke

two-way.
