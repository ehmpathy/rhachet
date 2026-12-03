# requirement: `rhx brains auth get` shows every usage window the brain reports, per account

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

for each account stored in the keyrack, `rhx brains auth get` shows every usage window the brain's
provider reports for that account — the session window and the week window, and any other window the
plan carries — each with its used share and its reset, plus the saved resets the plan holds. the
values match the brain's own usage read (claude code's `/usage`) for the same account at the same
time. the read goes through the brain's own adapter (the BrainCli), not a side command.

## .clamp

built under `.behavior/v2026_11_14.feat-brains-auth-use-get-set/`, on the year-long token model:

- `src/domain.operations/brain/auth/account/getAllBrainAuthUsage.ts` — each parked account, read
  with its own year-long token through the claude adapter, one usage call per account; the read
  writes naught
- `src/domain.operations/brain/auth/account/getOneBrainAuthUsageOfAccount.ts` — one account: a
  lapsed token is known by its date, a revoked or locked one by its slot, each with no usage call
- `src/domain.operations/brain/auth/account/claude/asBrainAuthUsageReadFromClaudeReply.ts` — casts
  the provider's usage reply: `five_hour` → session, `seven_day` → week, and the saved reset grants
- `src/domain.operations/brain/auth/account/claude/asClaudeUsageReplyDrift.ts` — a drifted reply
  fails loud, never reads as zero
- `src/domain.operations/brain/auth/account/record/setBrainAuthAccountsWeekLast.ts` — the `get`
  action keeps each answered week, so a later failed read still shows it, tagged stale
- `src/contract/cli/invokeBrainsAuthGet.ts` — tree and `--output json`

## .proof

owed — a test against at least two real claude subscriptions that compares `get` per account and
per window with the brain's own usage read of the same account (held with fulcrum F6, the seat set
aside for tests).

partial, held today, over a fake provider and no real account:

- `getAllBrainAuthUsage.integration.test.ts` — every window, saved reset, scope, and lapse per row;
  two reads at once; revoked, lapsed, and unreadable rows; the read writes no record
- `asBrainAuthUsageReadFromClaudeReply.test.ts`, `asClaudeUsageReplyDrift.test.ts`,
  `asBrainAuthUsageTree.test.ts`, `asBrainAuthUsageJson.test.ts` — the cast and both renders
- `blackbox/cli/brains.auth.acceptance.test.ts` — the built cli, tree and json; [case12] a table
  of two parked accounts, each row with its scopes and its lapse, read with no provider call
- the usage windows of a real reply on the built cli stay owed with the seats (F6)

## .merge gate

the pr that ships `brains auth get` (#760) does not merge to main while the real-seat proof above is
owed. the gate is held by the 5.3 handoff to the foreman (wall 1, F6), which names this entry; only
the wisher may lift it, by name, in this entry.

## .source

the wisher, 2026-11-14, wish `.behavior/v2026_11_14.feat-brains-auth-use-get-set/0.wish.md`
(task ehmpathy/rhachet#747), `.done when`.

amended by the wisher, 2026-11-23, in the #760 review: the requirement may name no tool outside
rhachet and the brain it adapts, since a consumer knows neither. the parity target is the brain's own
usage read.
