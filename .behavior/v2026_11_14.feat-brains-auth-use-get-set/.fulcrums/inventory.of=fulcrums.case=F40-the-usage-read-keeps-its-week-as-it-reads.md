# F40 — the usage read keeps its week as it reads

## .the fork

- `rule.require.get-set-gen-verbs` says a `get` never mutates. `getOneBrainAuthUsageOfAccount`
  writes one field, the account record's `weekLast`, when a read answers, so a later failed read
  still shows the last week, tagged stale (case=11 [t0]):
  - A. keep the write inside the read, named in its `.note`
  - B. return the week, and let the cli action `set` it after the read
  - C. rename the op to a `set*` that reads

## .taken

A. the write is a cache of what the provider just said, keyed to the account, idempotent, and
holds no token. B moves the same write one layer up and makes every caller of the read owe it, so
a second caller that forgets it silently loses case=11 [t0]. C names a read as a mutation, which
misleads more than the note does.

## .rework — clean

B is one return field, one `setBrainAuthAccountRecord` call in `invokeBrainsAuthGet`, and the
integration test moves its week assertion to the action.

## .confidence — 70%

the rule is plain and has no cache carve-out; the case for A rests on the cost of B, not on the
rule.

## .where

`src/domain.operations/brain/auth/account/getOneBrainAuthUsageOfAccount.ts`

## .verdict — reworked to B (peer round i001, r4 blocker.1 and r7 blocker.1)

two reviewers graded A a blocker: the read's write was also a read-modify-write of the record with
no lock, so a `set` that landed between them could lose the new lapse or the kept week.

- the read writes naught; `setBrainAuthAccountsWeekLast` keeps each answered week, and
  `invokeBrainsAuthGet` calls it after the read
- every record write goes through `setBrainAuthAccountRecordMutated`, which re-reads under the host
  mutex; `set` keeps the prior `weekLast` from that re-read
- the cost named under `.taken` is real and bounded: the get action is the one caller, and
  `setBrainAuthAccountsWeekLast.integration.test.ts` clamps the kept week and the concurrent write
- a later round (i003, r7 nitpick.2) asked that this write become best-effort, so a disk fault
  after a good read exits 0. disputed: the table is on stdout before the write, so naught read is
  lost, and a week write that fails quietly is the very loss case=11 [t0] exists to stop. the
  fault fails loud (`rule.forbid.failhide`); the help's claim is that a read writes no token, and
  it writes none

## .settled — by the driver, 2026-11-24 (commander's order to settle clean fulcrums)

B is final: the read writes naught, and the get action keeps the week under the host mutex. no
question is left for the commander.
