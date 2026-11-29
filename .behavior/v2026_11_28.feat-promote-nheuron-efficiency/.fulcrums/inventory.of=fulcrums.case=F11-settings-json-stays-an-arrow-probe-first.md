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
- the real-file copy also snapshots the human's home settings: a home edit stops to reach a clone until the next
  findsert, and the copy regresses the `.home` chain of #779 and the fix shape of #852.
- line 11 only makes sense after (a); on main alone it untracks the committed arrow. it ships only with (a).

## .the probe (2026-11-29, `rhx settings.reload.probe`, two live clones, claude 2.1.330)
each probe asked a `--roles -driver` clone to run `uname -a`, which its PreToolUse `check-permissions` rule refuses;
the swap made the shield's two moves on the clone's actor dir (a real copy of `settings.of.repo.json` renamed over
the arrow, a pause, the arrow restored).

| probe | when | verdict |
|---|---|---|
| A, E | before any swap | refused by the hook at once |
| B | after a 3 s swap, clone idle | refused |
| C | a call **inside** a 40 s swap | no refusal; no tool result; the clone stalled on a modal it still shows |
| F | after a 40 s swap, clone idle | refused |

- a call that lands while `settings.json` is a real file misses its PreToolUse refusal and stalls the clone on a
  prompt (C). once the arrow is back, the hooks act again (B, F)
- the probe does not show WHY (a reload, a hooks-changed review, a lost layer); no mechanism is inferred from it
  (`rule.forbid.mechanism-inferred-from-outcome`). it shows the shield's swap window is the hazard, which (b) removes
  and (a) does not

## .not built in this pr
(b) itself. the shield exists for the adapter that writes `settings.json` by name, and the installed
`rhachet-brains-anthropic` is that adapter (0.4.3), so no version gate can skip the swap. a scratch redirect must
route the old adapter's write, the current adapter's write and the dispatch manifest through one span, and a
repo-actor clone reads `.claude/hooks.dispatch.manifest` through the reach path, so a reach swap moves the window
rather than removes it. caught: `.dream/v2026_11_29.feat.shield-writes-to-a-scratch-dir.md`.

## .rework
dirty: (a) and (b) rewrite the same layout writer and flip a dozen proofs each way.

## .confidence
97% that line 10 as written contradicts case 7; 80% that the swap window is what the field met (C reproduces a
stall on a live clone; the field's own trigger is the init that opens the window).

## .verdict
open — the commander's call: (b) next, or (c) then (a)
