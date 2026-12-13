# F21 — `run.bun` falls back to jit when its binary is absent

## .the fork

with `link:.` restored (F20), the guard's peer reviews run `npx rhachet run --repo bhrain --skill review`
through this repo's own `bin/run.bun`. on a host with no bun, the `.bc` binaries were never built, so
`run.bun` exec'd an absent path: exit 127, no hint, every lane a malfunction.

- (a) fix the dispatcher: `run.bun` checks for its `.bc` and execs `run.jit` when it is absent
- (b) edit the guard to call a published rhachet instead of the self-link
- (c) halt for a human to install bun on this box

## .taken

(a). the failed tool is one this repo builds, so the failure is its defect report
(`rule.forbid.workarounds`): (b) quiets it for this route alone, and every other bun-less checkout keeps
the 127. (c) fixes one box. (a) changes only a path that today dies; where bun built the `.bc`, the
fast path is untouched.

## .rework

clean — five lines in one file plus a clamp (`run.dispatch.acceptance` [case4], red without the
fallback, green with it). a revert is a two-line delete.

## .confidence

85%. the change ships in a pr whose wish is the ambient roleset, so a reviewer may ask for it to ride
its own pr; the split is clean.

## .where

`bin/run.bun`; `blackbox/cli/run.dispatch.acceptance.test.ts` [case4].

## .verdict

open — pr review may move it to its own pr.
