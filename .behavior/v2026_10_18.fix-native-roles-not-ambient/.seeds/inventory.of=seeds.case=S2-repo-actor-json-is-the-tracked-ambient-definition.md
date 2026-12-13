# S2: the repo actor's `actor.json` is the tracked definition of the ambient set

## .said

> why wouldnt the ambient actors actor.json be tracked ?

> how would its definition otherwise be tracked?

> seems like the root cause defect

> atleast for repo=ambient actor

## .settled

- the root cause: the ambient roleset has no tracked definition, so every reader derives it as "all
  linked". the repo actor's `actor.json` holds `{ brain, roles }` — identity, not runtime state — and was
  ignored beside the true runtime records (`roles/` log, `clones/`)
- so the repo actor's `actor.json` is tracked, and its `roles` IS the ambient set. a repo reads it, reviews
  it in a pr, and edits it to make a role ambient or not
- `roles/` and `clones/` stay ignored: they derive from a run, not from `{ brain, roles }`
- scope: the repo actor (`repo=ambient`) alone. every other actor's record stays host-local

## .landed

- `1.vision.yield.md` — the contract is reshaped around the tracked record
- `.fulcrums/inventory.of=fulcrums.case=F1-ambient-set-is-the-tracked-record.md` — ruled, superseded
