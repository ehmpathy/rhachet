# requirement: every skill and every trigg has a uri

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

each skill and each trigg is addressable by a uri, and its scheme is its kind: `skill://`, `hook://`, `cron://`,
`sock://`. that one uri names it in every declaration, flag, report, and record. a keeper is a skill, so its address is
`skill://`. a new kind of trigg has a scheme before it ships.

`rhx get <uri>` answers for every kind. bare, it shows what runs on it, each one's last outcome, and its quarantines.

## .clamp

owed. one list of schemes, closed, that every reader and writer of an address goes through.

## .proof

owed. for each kind: `rhx get <uri>` answers, and a run's record, its quarantine, and the `del` it names all print the
same uri. one test walks the closed list of kinds, so a kind with no scheme fails it.

status: owed

## .source

the wisher, 2026-12-29 (seed S144; invariant `[i002]`; fulcrums F108, F112), in
`.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`; amended by the wisher, 2026-12-29 (seeds
S148, S153): `keep://` is gone.
