# S193 — no shoehorns, record over entry, and the constraints move to the repo

## .said

2026-12-31, on `inDisk: string[] | null` beside a sum:

> seems like a weird shoehorn; 183 + /** null where it has no disk sum */ 184 + inDisk: string[] | null;

> what other shoehorns exist that should be eliminated ?

> ensure to skepticize those along the way

> also, entry vs record? i thought we prefer record over entry as a term

> and dont forget to promote the constraints out of the route dir and into .agent/repo=.this

## .settled

- a fact belongs on the part it is a fact of; a null or a second list that stands in for that is a defect
- each later change is judged for the same
- a ledger has records, never entries
- the constraints are the repo's, so they live in its briefs and outlast this route

## .landed

| what | where |
|---|---|
| the shapes | F396; `src/domain.operations/mech/**` |
| the words | F394; `term=mech.trigg`, `term=mech.budget.ledger` |
| the constraints | F395; `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech*/` |
