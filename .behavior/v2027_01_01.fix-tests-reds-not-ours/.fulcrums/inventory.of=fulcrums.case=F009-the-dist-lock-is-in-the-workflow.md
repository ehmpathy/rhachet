---
disputes: behavior-intent-coverage/i001/blocker.1
confidence: 98%
verdict: null
rework: clean
revoke: two-way
---
# F009: the read-only `dist/` lock is in the diff, though not in the reviewer's scope

## .the fork

- **concede** — add the lock to this pull
- **dispute** — the lock is in this pull already; the review scope left out `yml`

## .taken

dispute. `.github/workflows/.test.yml:237` carries `chmod -R a-w dist` in the integration shards, pushed and proven in CI (three shards green, `dist/ is read-only for the suite` logged).

## .the three tests

- reachable: no. the harm named is a second writer of `dist/` that no clamp stops; the clamp is there, so the steps to the harm start from a fact that is false
- rational: no. a claim that a file is absent from a diff is checked by a read of the file, and the file is there
- relevant: yes, in the sense that the lock is part of the wish; it is met

## .the rest

- baseless: no. i read the workflow line before i wrote this: `.github/workflows/.test.yml:237`
- reckless: no. were the dispute wrong, the cost is one added line in a workflow, two-way
- orphaned: no. none, the lane scope left out `yml` files, and no work of ours follows from that

## .rework

clean.

## .revoke

two-way.
