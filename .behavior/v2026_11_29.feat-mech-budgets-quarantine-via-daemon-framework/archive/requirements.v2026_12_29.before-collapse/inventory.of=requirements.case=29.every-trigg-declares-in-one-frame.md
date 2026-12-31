# requirement: every trigg declares in one frame

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

a role declares a hook, a cron, and a sock in one closed shape, `RoleTrigg`: a `source`, a `filter`, an `invoke`, and an
optional `budget`: five keys with `kind`, no name. no kind has a key the others lack, and a trigg belongs to no role.

- all three sit in the role's build under one `triggs: { hook, cron, sock }`, beside `skills` (the wisher, 2026-12-29)
- `source` says why it runs: the address of a brain event (`hook://brain.onStop`), or the command that gets a cron's
  ticks (`rhx get cron://PT1H --output echo`) or a sock's events (the wisher, 2026-12-29)
- a process left alive on purpose is no trigg. it is a skill with `keeper` (a keeper), declared under `skills:`
  (amended by the wisher, 2026-12-29, seeds S148, S150, S153)
- why a budget sits above the default is a `reason` inside that budget, never beside it (the wisher, 2026-12-29)
- the older `hooks.onBrain.<event>` form is still read
- `filter` is required on a hook and a sock, and may be `null`; one left out is refused where authored (the
  wisher, 2026-12-29)
- how many events one run of a sock takes is `--limit` in its `source`, never a key of its own (the wisher,
  2026-12-29)
- a key outside the shape is refused, never dropped (the wisher asked for a constrained shape, 2026-12-29)
- `invoke` is one `rhx` call of a skill, as typed in a terminal, never a wider shell line
- an entry with no budget runs under its skill's own
- two entries alike in `source` and `invoke` are refused where authored: widen the `filter`
- `mech.yml` files skills under `skills:` and the three kinds under `triggs:`, apart

## .clamp

owed.

## .proof

owed. acceptance tests: a role build with one of each kind; the generated `mech.yml` lists each under its
header; each runs its skill with its params, under its own budget where set, else its skill's; one refusal
for an unknown key, and one for a `filter` left out.

## .source

the wish of `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`, 2026-12-28 (seeds
S109, S110; fulcrums F89, F91); amended by the wisher 2026-12-29 (seeds S118, S119, S122, S124, S129, S132, S136, S148,
S150, S153; fulcrums F97, F98, F99, F102, F103, F106, F112). the shape: that behavior's `1.vision.domain.object=RoleTrigg.md`.
