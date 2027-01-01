---
disputes: enroll-impl-arch-defects/i004/nitpick.7
confidence: 95%
verdict: null
rework: clean
revoke: two-way
---
# F015: the skill infers a suite run from `JEST_WORKER_ID`

## .the fork

- **concede** — an explicit `--build` flag, shown in `--help`
- **dispute** — F012 makes the argument: a flag a suite must pass is a flag it can forget

## .taken

dispute. see F012. the reviewer rates it minor, and notes that the ci lock makes the signal safe.

## .the three tests

- reachable: no. the signal is set by jest itself in each worker
- rational: no. no run has shown a jest-launched call that wanted a build
- relevant: yes, in that the input is ambient; F002 decided it

## .the rest

- baseless: no. `[case5]` and `[case6]` run both branches
- reckless: no. a flag can be added later; two-way
- orphaned: no. none, the help names the signal
