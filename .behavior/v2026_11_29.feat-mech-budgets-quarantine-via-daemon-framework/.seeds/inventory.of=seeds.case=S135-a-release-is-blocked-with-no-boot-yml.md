# S135 — a release is blocked with no `boot.yml`, in this pr

## .said

2026-12-29:

> yeah, the manifest introspection should begin to block on no boot.yml; we should make that required. are you sure we
> don't already? i'm pretty sure we did.

and on whether it belongs to mech budgets:

> it absolutely has to do with mech budgets, as that's what enforces they'll actually get added. otherwise, we add
> budgets and no one is forced to use them -> no one uses them -> a tree falls in the woods and no one is around.

## .settled

- `rhx repo introspect` refuses a role with no `boot.yml`
- the check ships here, with the mech budgets: a budget no one must declare is a budget no one declares

## .landed

| what | where |
|---|---|
| the check, and what the older gate did | F107 |
| the requirement | requirement 37, `behavior/inventory.of=requirements._.md` |
| the vision | the yield, `.the verbs`, `.rollout` |
