# S154 — the maximum always caps, and the constraints collapse and renumber

## .said

2026-12-29, on whether the constraints had sprawled:

> whats the invariant tree? and has it sprawled? should we collapse?

on a skill with no budget, under a role or a repo with a maximum:

> obviously still cap it

> and yes, collapse; should we reindex them while we have a chance, too? or is it too late

> same with the assumptions and guarantees though. should we collapse those too?

## .settled

- a `budget.per.maximum` caps every run it covers, a skill with no budget of its own included
- the invariants collapse, 25 to 19, by the five merges shown to the wisher
- each constraint's number is anew now, since no code and no test cites one yet

## .best guesses, told to the wisher

- the assumptions collapse too, 13 to 10; the guarantees stay at 7, one per surface a consumer touches, with their
  repeats cut (90%)
- a broken budget value is ignored and named, and the skill runs under the next layer (F119)

## .landed

- `constraints/`, and `archive/index.of=constraints.v2026_12_29.tsv`
- `appendix/settled.docs-pass.md` .16 to .20
