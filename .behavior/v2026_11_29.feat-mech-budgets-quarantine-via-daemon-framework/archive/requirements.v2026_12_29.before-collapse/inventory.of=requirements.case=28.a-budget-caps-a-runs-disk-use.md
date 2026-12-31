# requirement: a budget caps a run's disk use

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

a role or a repo can cap the disk a mech uses, both how much and how fast, as it caps cpu and ram.

- two keys sit in the `iron` group: `iron.disk.size` (`'GiB 5'`) and `iron.disk.rate` (`'MiB/s 50'`)
- `iron.disk.size` caps the space a mech occupies, so a ledger never grows beyond the cap: a run that
  writes past it is cancelled and struck
- `iron.disk.rate` caps bytes written per second: a run past it is spread (slowed to the rate),
  always: never cancelled, never struck. it never counts reads (the wisher, 2026-12-28)
- with both keys set, each answers for itself: a write that does not fit the size is refused and
  struck, however slow; one that fits but comes too fast is spread
- each key reads one unit family in every layer (`budget.sum`, `budget.per.default`, `budget.per.maximum`, a named mech,
  a keeper)
- a declared size confines the mech's writes to its own dir, and both keys work with no root and no
  timer (the wisher, 2026-12-28)
- the cap spans every live run that shares the dir, never one run at a time
- a keeper takes both keys in its one budget, which caps the run and what it leaves alive together; its box is capped
  before its run starts (amended by the wisher, 2026-12-29, seeds S148, S150, S153; the vision's F87)

## .clamp

owed. the write counter and landlock (the vision's F80, F81, F82), each probed:
`rhx mech.disk.probe`, `rhx mech.disk.size.probe`.

## .proof

owed. acceptance tests: a `mech.yml` that sets `iron.disk.size`, a run that writes past it, the run
cancelled and struck; a `mech.yml` that sets `iron.disk.rate`, a run that writes fast, the run
spread under the cap and unstruck; a keeper whose kept process writes past its size, ended and struck.

## .source

the wish of `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`, 2026-12-10:
disk caps are wanted in the `iron` group, both space and rate (seeds S102, S103; fulcrum F79).
