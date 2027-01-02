# requirement: a role with no `boot.yml`, or no budgets, is not released

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

`rhx repo introspect`, which every role package runs before a release, refuses a role, exit 2, with the role and what
to add named, where it has:

- no `boot.yml`
- a `boot.yml` with no token budget (`budget.tokens`)
- a skill or a trigg that no budget of its role reaches: none of its own, and no `budget.per` for the role. a keeper is a
  skill, so it needs one too
- a fault that `rhx init` would ignore or skip:
  - a `mech.yml` that won't parse
  - a trigg with a key outside the five (`kind`, `source`, `filter`, `invoke`, `budget`), no `filter`, or a repeat of
    another
  - a budget value that is mistyped, has no unit, sits where it may not, or is above its maximum
  - a keeper with no `reason`

this is the one list of what fails a package's build; every other doc cites it. it is also the one place a budget is
demanded: rhachet ships no default, so a role not yet released has no limit until its author, or the repo, writes one
(requirement 43).

what the same fault does in a `repo=.this` role, or in a repo that uses the package:
[requirement 41](./inventory.of=requirements.case=41.who-a-roles-fault-blocks.md).

## .clamp

owed. it goes beside the checks `introspect` already makes on each role it packs.

## .proof

owed. an acceptance test per line above: a role package with one such role is refused and named; with the lack filled,
it packs.

status: owed

## .source

the wisher, 2026-12-29 (seed S135 for the file, S144 for both budgets; fulcrum F107), in
`.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`; amended by the wisher, 2026-12-29 (seeds
S152, S153): no default budget ships, and a keeper counts as a skill.
