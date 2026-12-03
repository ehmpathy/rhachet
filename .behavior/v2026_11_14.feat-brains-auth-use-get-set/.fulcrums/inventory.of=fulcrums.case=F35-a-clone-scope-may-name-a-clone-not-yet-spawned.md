# F35 — a clone scope may name a clone not yet spawned

## .the fork

- `use --scope @:<slug>` names a clone by its slug. the slug may match no clone of this repo:
  - A. allow it: write the holder, so the clone takes the account at its first spawn
  - B. refuse it: a slug no clone carries is a typo, named with `rhx clone list`

## .taken

A. case=4 [t0], a critipath, puts c@ on `@:driver2` so `@:driver2` spawns on c@: the clone is named
before it runs. a refusal would break that path. `get` names the scope on the account's row, so a
typo is visible at the next read, and `use` at the right slug fixes it with no account lost.

## .rework — clean

B is one check in `asBrainAuthScopeFromInput` against `getAllClonesOfRepo`, plus a `--new` flag for
the case=4 [t0] path. no caller is hardened against the allowance.

## .confidence — 75%

the vision demos the unspawned path, but never weighs a typo; the wisher may want B with a flag.

## .where

`src/domain.operations/brain/auth/account/holder/asBrainAuthScopeFromInput.ts`

## .verdict — settled A by the driver, 2026-11-24 (clean rework; commander's order to settle clean fulcrums)

A stands. case=4 [t0] is a critipath that names a clone before it spawns, and B breaks it unless it
adds a flag. a typo is visible on the next `get`, and the fix loses no account.
