# F35 — a bare init shows usage only where the record names no package role

## .the fork

on main, `rhx init` with no `--roles` printed usage and listed the roles to link: a bare init was a
mistake to correct. S7 makes a bare `rhachet init` the command every install runs.

- (a) gate the usage block: show it on a bare init, no flag asked, where the record names no
  package role — the repo that has none linked yet and needs to learn how to add one
- (b) keep it on every bare init: every `npm install` prints a how-to-add-a-role block to a repo
  that already has its roles
- (c) drop it: a fresh repo's first bare init teaches naught

## .taken

(a). `invokeInit.ts`: `if (deltas === null && isRecordBareOfPackages && !isStepAskedByFlag)`.
an asked `--hooks`, `--keys`, `--prep` or `--config` was the work, so it shows no usage either.

proofs: `init.acceptance` [case6] — a repo with no package role in its record, bare init, usage
shown, snapshotted; the old bare-init test now asserts no usage, since its record names package
roles.

## .rework

clean — one condition in `invokeInit.ts` and two assertions.

## .confidence

80%. (a) follows from S7; the wisher has not said which repos should see the block.

## .where

`src/contract/cli/invokeInit.ts`, `isRecordBareOfPackages` · `blackbox/cli/init.acceptance.test.ts`.

## .verdict

settled by the director, 2026-12-13: a bare init with roles has work to do, so it shows no usage;
concur. (raised by the r012 lane, i005.)
