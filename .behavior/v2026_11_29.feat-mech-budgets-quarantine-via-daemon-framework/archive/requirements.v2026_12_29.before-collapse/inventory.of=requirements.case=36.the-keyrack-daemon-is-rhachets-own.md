# requirement: the keyrack daemon stays as it is

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

mech budgets leave the keyrack daemon as it is. it has no budget and no box, takes no strike, and is never quarantined. a
run whose `rhx keyrack unlock` started it ends as any run does: the daemon stays up, and the skill is not struck for it.
a role declares naught for it.

amended by the wisher, 2026-12-29 (seed S156): a budget and a box for the daemon are set aside, for now. they were
argued in fulcrums F104 and F116.

## .clamp

owed. the orphan check at a run's exit knows the keyrack daemon.

## .proof

owed. an acceptance test: a budgeted skill unlocks a key and exits; the daemon is still up, and the run is `struck: 0`.

## .source

the wish of `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`, 2026-12-29 (seed S125, a lean;
fulcrum F104); amended by the wisher, 2026-12-29 (seeds S150, S153, S156).
