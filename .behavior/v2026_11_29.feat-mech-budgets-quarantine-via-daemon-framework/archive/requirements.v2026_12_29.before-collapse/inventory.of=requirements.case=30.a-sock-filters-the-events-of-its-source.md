# requirement: a sock filters the events of its source

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

a sock entry names a `source` and a `filter`, so it runs only for the events it wants; `filter: null` says every one,
and a filter left out is refused (amended by the wisher, 2026-12-29, seed S119). any role's entries may read one sock,
each with a filter of its own; two alike in `source` and `invoke` are refused where authored.

## .clamp

owed.

## .proof

owed. acceptance tests: two entries on one sock with two filters; an event of each kind runs its own entry
alone; an event no filter matches runs none, and its sender is told.

## .source

the wish of `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`, 2026-12-28 (seed
S109; fulcrum F90).
