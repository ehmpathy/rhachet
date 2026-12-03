# F29 — the repo scope is kept, keyed by the git common dir

## .the fork

- A. scopes `grove | repo | tree | @:<slug>`; a repo holder is keyed by the git common dir
- B. scopes `grove | tree | @:<slug>`; repo dropped, as the wisher allowed if it proved messy (S8)

## .taken

A. the repo holder is the same holder dir as tree and clone, with a different key. the main
checkout and every worktree share one git common dir, so the key needs no registry, and a new
worktree inherits the repo's account with no step. the lookup order gains one rung:
clone → tree → repo → grove. naught about it is messy.

## .rework — clean

drop one enum value and one rung of the lookup.

## .confidence — 85%

a repo with no git common dir (a bare dir outside git) has no repo scope; `use --scope repo` there
refuses and names `tree` or `grove`. that edge is small, but unwalked until the blueprint.

## .where

`1.vision.yield.md` → a scope is a holder; the contract; the skeptic's pass
