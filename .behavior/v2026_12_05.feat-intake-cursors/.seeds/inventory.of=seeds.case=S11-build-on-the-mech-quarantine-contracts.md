# S11 — build on the mech quarantine contracts, released first; mock them in tests until then

## .said

and let's make this clear that we expect the contracts of the quarantine mech.yml pull to be released before us. so we build upon those contracts. (and mock them out in tests ahead of ready if needed)

## .settled

- the sock and quarantine contracts of `beav/feat-mech-budgets-quarantine-via-daemon-framework` (the mech.yml pull) release before this behavior
- this behavior builds on those contracts; it ships no sock framework of its own
- until those contracts land, tests stand in for them with a declared fake of their shape; the fake retires once they release

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` § dependencies | the release order and the contracts consumed |
| `1.vision.inventory.of=assumption.*` | the mech contracts release first, in the shape read |
| `.fulcrums/…case=F23-…` | settled by the wisher: depend on the mech contracts, never a parallel sock |
