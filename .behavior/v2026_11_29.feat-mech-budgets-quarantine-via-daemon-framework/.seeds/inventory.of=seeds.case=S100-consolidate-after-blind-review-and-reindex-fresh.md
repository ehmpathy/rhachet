# S100 — consolidate after a blind review, reindex fresh, archive first

## .said

yeah, lets consolidate after blind review

and lets rename the ids too

reindex them fresh

and then have another blind reviewer check again that no crucial invariants were missed

also, archive the old invariant set before we cut

$route/archive

## .settled

- the constraint inventories are consolidated in the order a blind review proposed: 39 invariants
  to 20, 11 assumptions to 10, 7 guarantees kept
- every constraint is numbered anew, from `i001`, `a001`, `g001`; no old number survives as a gap
- the set before the cut is archived, frozen, at
  `$route/archive/constraints.v2026_12_10.before-consolidation/`, with an index of where each old
  number went
- a second blind reviewer then checks the new set against the archive, so no crucial invariant is
  lost in the cut

## .landed

| where | what |
|---|---|
| `constraints/` | the 20 invariants, 10 assumptions, and 7 guarantees, reindexed |
| `archive/constraints.v2026_12_10.before-consolidation/index.of=old-to-new.md` | where each old number went |
| F65–F68 | the four conflicts the review found, each best-guessed |
| — | the second blind review: owed, after this cut |
