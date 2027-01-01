---
disputes: arch-hazards-behavior/i003/nitpick.2
confidence: 95%
verdict: null
rework: clean
revoke: two-way
---
# F012: `JEST_WORKER_ID` is the signal that a suite runs the skill

## .the fork

- **concede** — an explicit `--build skip|ifstale` flag
- **dispute** — the signal is the wisher's verdict (F002): no caller is asked to remember a flag

## .taken

dispute. a flag that a suite must pass is a flag a new suite can forget, and the race returns. the variable is set by jest in each worker, and a child inherits it. the help says so, and now says how a shell inside a jest process builds.

## .the three tests

- reachable: no. a human shell is not a jest process, except an ide test terminal, and the help says to unset the variable there
- rational: no. that case has not occurred in the log of any run
- relevant: yes, in that the signal is ambient; F002 decided it

## .the rest

- baseless: no. `[case5]` and `[case6]` run both branches
- reckless: no. a flag can be added later; two-way
- orphaned: no. none, the help names the signal and how to build from a jest shell
