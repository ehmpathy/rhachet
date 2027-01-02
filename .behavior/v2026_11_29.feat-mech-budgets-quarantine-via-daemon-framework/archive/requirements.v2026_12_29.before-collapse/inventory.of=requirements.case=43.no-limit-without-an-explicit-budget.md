# requirement: no limit without an explicit budget

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

a run has a limit only where someone wrote one: its role's `mech.yml`, or the repo's `.agent/budget.mech.yml`.

- rhachet ships no default, and `rhx init` never writes the repo's file. a key set in neither has no limit. a
  `budget.per.maximum` sets it too: where a skill has no value of its own and no default, the maximum caps it
- the repo's file is opt-in. it takes `budget.sum`, `budget.per.default`, and `budget.per.maximum`, and covers each role in
  the repo, those with no `mech.yml` too
- a skill no budget reaches is still measured: each run writes its ledger record, so an author prices it from figures. it
  is never struck, cancelled, or auto-quarantined, and a process it leaves is not ended. a quarantine set by hand still
  applies to it
- an upgrade changes naught for a role with no budgets
- the release gate stays: a published role gets its budgets at its next release (requirement 37)
- every run is measured, and one that a budget reaches is capped by it

## .clamp

owed.

## .proof

owed. acceptance tests: a role with no budget and no repo file runs a skill that uses far more than any usual cap, and
it is unstruck, uncancelled, and has a ledger record; the repo's file, once written, caps the same skill, with
a maximum alone too; `rhx init` writes no budget file.

## .source

the wisher, 2026-12-29 (seed S152; seed S154 for the maximum), in
`.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`.
