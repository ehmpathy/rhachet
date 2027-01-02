# S152 — no limit applies without an explicit budget

## .said

2026-12-29, on what limits apply on upgrade day (`appendix/review.incoherences-and-omissions.md`, D4):

> none apply without an explicit mech.yml on the roleset

> right? alternatively, could have one in .agent/budget.mech.yml top level for the whole repo too, that folks can opt
> into. but no defaults.

## .settled

- a run has limits only where its role's `mech.yml` sets them, or where the repo opts in. rhachet ships no default
- the repo's own file is opt-in, at `.agent/budget.mech.yml`; `rhx init` never writes it. it replaces the
  `.agent/mech.yml` that init wrote where absent (F23)

## .best guesses, told to the wisher

- a run with no budget is still measured in the ledger, so its author can price it from figures (90%)
- with no budget, naught is struck or killed: a leftover process included (85%)
- the repo's file, where a human adds one, covers each role in the repo, those with no `mech.yml` too (90%)
- the release gate stays: a role package with no budgets fails its own build (S144), so each role gets its limits at its
  next release (90%)

## .landed

owed, with the docs pass that follows D1.
