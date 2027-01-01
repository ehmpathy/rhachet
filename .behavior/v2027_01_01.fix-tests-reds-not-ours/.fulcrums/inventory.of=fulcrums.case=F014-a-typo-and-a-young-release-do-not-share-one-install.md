---
disputes: enroll-impl-arch-defects/i004/nitpick.4
confidence: 90%
verdict: null
rework: clean
revoke: two-way
---
# F014: a packument 404 beside a tarball 404

## .the fork

- **concede** — `release-unserved` only when every 404 line has the tarball shape
- **dispute** — the mixed log has no path; F010 makes the argument

## .taken

dispute. pnpm looks up each name before it fetches a file, so a typo stops the install at the lookup and no tarball fetch follows. the reviewer says the same: "unlikely in practice".

## .the three tests

- reachable: no. no step leads from a typo'd name to a tarball fetch in one install
- rational: no. no mixed log exists in run 53004349761 or in the fixtures
- relevant: yes, in that a typo must not read as a retry; a lone packument 404 stays `package-absent`

## .the rest

- baseless: no. see F010; the tests of `[case8]` cover a lone packument 404 and a second cause
- reckless: no. were i wrong, a human reads a retry hint for a typo once, and the output tail names the url; two-way
- orphaned: no. none, the extant tests cover both sides of the edge
