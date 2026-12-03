# F33 — `del` sweeps an account's copy at a gone checkout, rather than refuse on it

## .the fork

- an account is held at a tree or repo scope whose checkout is gone from disk, and a human runs
  `del` on it:
  - A. refuse, as for any holder: `account in use`, the scope named
  - B. sweep the copy with the account, and name it in the plan beside the keyrack and the record
  - C. sweep every holder of the account, at every scope, with no refusal at all

## .taken

B. under A the refusal can never close: `use --scope tree` reads the cwd, and the checkout is gone,
so no `use` can move the account off that scope. the refusal names a fix the human cannot run.
under B the copy goes with the account it copies, and the plan names it first, so naught is swept
unseen. C would drop the refusal case=12 [t2] and case=13 [t2] require for a scope a spawn can
still reach.

a dead clone's copy still refuses, marked `(dead)`: case=13 [t2] names that refusal, and
`rhx clone prune` is its sweep.

## .rework — clean

one filter in `delBrainAuthAccount`; the `sweeps` field and its tree row.

## .confidence — 80%

case=13's note says a later sweep of absent checkouts retires such a copy, and names no command for
it; `del` is the one verb that already forgets the account the copy holds.

## .where

`src/domain.operations/brain/auth/account/delBrainAuthAccount.ts` ·
`src/domain.operations/brain/auth/account/asBrainAuthDelTree.ts`
