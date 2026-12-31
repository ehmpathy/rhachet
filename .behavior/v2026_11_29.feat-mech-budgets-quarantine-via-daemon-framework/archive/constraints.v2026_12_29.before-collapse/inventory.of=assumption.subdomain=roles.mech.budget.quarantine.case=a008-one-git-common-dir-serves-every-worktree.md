# a008 — one git common dir serves every worktree

## .claim

every worktree of one clone answers the same `git rev-parse --git-common-dir`, and the user may
write under it.

## .evidence

git's worktree docs; the #888 quarantine already lives at `<git common dir>/rhachet/quarantine/`

## .strength

strong

## .blast radius

a worktree with its own common dir would miss a quarantine set in another (`[i004]`), and its run
ledger would split (`[i015]`)

## .on break

surfaced: a run whose common dir cannot be read or written is refused with a `ConstraintError` that
names the dir

## .review-by

2027-05-30
