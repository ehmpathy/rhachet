# requirement: a budget has a sum, a default, and a maximum

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

a role (in its `mech.yml`) and a repo (in its opt-in `.agent/budget.mech.yml`) each set, under one `budget:`:

- `budget.sum`: what all live runs together may use, at one instant
- `budget.per.default`: what one mech gets where it sets no value of its own
- `budget.per.maximum`: what no one mech passes, whatever it sets, and where it sets naught. the lower of the role's and
  the repo's binds, and a value above it is lowered to it

the word is `maximum`, never `max`.

a run has a limit only where someone wrote one in those two files. rhachet ships no default, and `rhx init` never
writes the repo's file. a key that no layer and no maximum sets has no limit. a run no budget reaches is still measured,
never struck, cancelled, or auto-quarantined (amended by the wisher, 2026-12-29, seeds S152, S154).

## .clamp

owed.

## .proof

owed. acceptance tests: a mech with a role's default runs under it; a mech no budget reaches runs with no limit and
writes its ledger record; a mech that sets no value, under a maximum alone, is capped at the maximum; one above the
maximum fails its package's build, and is lowered to the maximum at a run; runs past the sum are refused or ended,
unstruck.

## .source

the wish of `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`, 2026-12-29 (seeds S113, S116;
fulcrums F93, F96); amended by the wisher, 2026-12-29 (seeds S152, S154).
