# F11 — defer the `errored 💥` glyph on a detached login

**the fork:** (a) leave the shared unlock row label `errored 💥` as is, so a detached login (exit 2,
"approve, then re-run") renders under the malfunction glyph · (b) part the label by the cause's
class in `emitKeyrackKeyBranch.ts`: a `ConstraintError` cause wears ✋, any other wears 💥.

**taken at first:** (a), with a caught dream (since removed).
the row above it already prints `✋ not yet approved` and the exact `next:` re-run, so the reader
is told the fix; the mismatch is in the summary row alone. the label predates this route and
serves every vault.

**rework:** dirty — (b) changes a label every keyrack vault renders, so it resnaps errored rows
across the keyrack acceptance suite, far past this route's diff.

**confidence 70%:** the detach is the most common errored row a robot will now see, which makes
the 💥 more visible than before. if the wisher wants it in this route, (b) is a small code change
with a wide resnap.

**where:** `emitKeyrackKeyBranch.ts`, `asKeyrackUnlockExitCode.ts` (the classifier to reuse).
**verdict:** overruled before the council, by the peer round on 5.1 and by
`rule.forbid.deferrals-short-of-a-dedicated-pr` (no deferral short of a dedicated-PR refactor).
(b) landed: `asKeyrackErroredFault` classifies the cause once, and feeds both the exit code and
the row, so a constraint cause renders `errored ✋`. the resnap was one row in one snapshot file,
not the suite-wide ripple the rework column guessed.
