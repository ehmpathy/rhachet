# S168 — does ctrl-c kill keepers

## .said

2026-12-30, on whether an event is kept while a role's config can't be read:

> yes

2026-12-30, on whether a ctrl-c, with no budget set, leaves alive the daemons a skill started:

> does ctrl-c kill keepers?

## .settled

- an event is kept, never dropped, while a role's config can't be read
- a ctrl-c never ends what a keeper keeps up, whether or not a budget reaches it. it ends that call's own first process
- whether a skill that is no keeper, with no budget, leaves its daemons alive on a ctrl-c is not ruled yet: it stays as today till then (F201)

## .landed

- F266's verdict
- blueprint, contract 8; usecase 12; `define.keeper.md`; F183
