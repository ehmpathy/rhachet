# requirement: a role's cost reads whole, or as its boot and its mechs apart

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

- `rhx roles cost` shows both halves of what a role costs: its boot, and its mechs
- `rhx roles boot cost` shows the boot alone
- `rhx roles mech cost` shows the mechs alone

## .clamp

owed.

## .proof

owed. acceptance tests: each command on a role with both; the whole equals its two halves; a hook already
installed as `roles cost --all --when hook.onStop` still checks the boot.

## .source

the wish of `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`, 2026-12-28 (seed S111;
fulcrum F92).
