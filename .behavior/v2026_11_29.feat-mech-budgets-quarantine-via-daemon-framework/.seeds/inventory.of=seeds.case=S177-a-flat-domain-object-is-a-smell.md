# S177 — a flat domain object is a smell

## .said

2026-12-30, on `MechInvocationRecord`, with some 30 fields side by side:

> this dobj is suspiciously flat. insufficiently decomposed?

and on the split that was proposed, for the blueprint, the constraints, and the briefs:

> yes

## .settled

- the ledger's record is a union of six kinds, each with its own fields; an invocation's are in groups
- how a run ended is said once, by the outcome its callers read too

## .landed

- F340
- blueprint, contracts 8, 9, 10, 17
- `g005`, `i013`; `define.strike-and-quarantine`; `term=mech.budget.ledger`, `term=mech.budget.spread`, `term=mech.invocation`
