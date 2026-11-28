# F11 — `settings.json` stays an arrow; probe the reload first

## .the fork
- (a) ship line 10 as written: `brain/.claude/settings.json` becomes a real file that merges the grove and the
  repo hooks; line 11 drops `!/settings.json` from the brain dir allowlist
- (b) design A: keep the arrow chain (`settings.json → settings.of.grove.json → .home/.claude/settings.json →
  ~/.claude/settings.json`); the shield never swaps or relinks `settings.json` (the old adapter writes to a scratch
  path, then its hooks merge into `settings.of.repo.json`); first, a probe with a real clone measures whether a
  `settings.json` change drops the `--settings` hooks
- (c) ask the wisher to amend requirement case 7, then (a)

## .taken
(b), with (c) put to the commander as the one decision this vision cannot make.
- line 10 inverts requirement case 7 of `.agent/repo=.this/role=any/briefs/behavior/inventory.of=requirements._.md`
  ("a real file where an arrow belongs is replaced by the arrow") and its proofs, e.g.
  `setBrainDirSettingsLayout.integration.test.ts` [case2–6], `withBrainDirSettingsShield` [case4],
  `upgrade.default-actor-migration.journey.acceptance` [t1, t2]. `rule.forbid.dropped-behavioral-requirements`
  lets only the wisher amend it; this wish comes from a nheuron seat.
- nheuron's cause ("a reload drops the hooks that came by `--settings`") was read from a ledger gap after each init
  window (one day's ledger, no hook ran after the init's last write), never probed against claude directly
  (`rule.forbid.mechanism-inferred-from-outcome`). the trigger nheuron names is rhachet's own shield churn, which
  (b) removes.
- the real-file copy also snapshots the human's home settings: a home edit stops to reach a clone until the next
  findsert, and the copy regresses the `.home` chain of #779 and the fix shape of #852.
- line 11 only makes sense after (a); on main alone it untracks the committed arrow. it ships only with (a).

## .rework
dirty: (a) and (b) rewrite the same layout writer and flip a dozen proofs each way.

## .confidence
97% that line 10 as written contradicts case 7; 55% that (b) cures every reload the field met (the probe decides).

## .verdict
open — the commander's call; the probe result goes into the pr body either way
