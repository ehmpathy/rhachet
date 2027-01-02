# requirement: a role of `repo=.this` declares hooks, crons, socks, and keepers with ease

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

a role that lives in the repo itself, `.agent/repo=.this/role=<role>`, declares its own hooks, crons, and socks (under
`triggs:`) and its keepers (a skill with `keeper`, under `skills:`), as a published role does, with no package and no
build. amended by the wisher, 2026-12-29 (seeds S148, S150, S153): a keeper is a skill.

## .clamp

owed. today `getLinkedRolesWithHooks` skips `repo=.this`, so such a role can register none.

## .proof

owed. acceptance tests: a `repo=.this` role with one hook, cron, sock, and keeper in its `mech.yml`; `rhx init`
installs each; each runs its skill; the entry removed, `rhx init` removes it.

## .source

the wish of `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`, 2026-12-29 (seed S120;
fulcrum F100: its `mech.yml` is written by hand, beside its `boot.yml`).
