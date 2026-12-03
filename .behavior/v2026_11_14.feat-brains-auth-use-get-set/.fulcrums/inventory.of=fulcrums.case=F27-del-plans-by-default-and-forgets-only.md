# F27 — `del` plans by default, forgets a parked account, and refuses one in use

## .the fork

- A. plan by default; `--mode apply` removes the parked login from the keyrack; an account in use
  at a scope refuses, with the scope named; no provider revoke
- B. remove at once, from any holder, with a provider revoke

## .taken

A. a deleted login needs a human and a browser to restore, so the bare call must not destroy
(`rule.require.safe-by-default`). a revoke would also sign out the holder in use.

## .rework — clean

a mode flag and one guard.

## .confidence — 80%

q5 asks the wisher whether a revoke is wanted.

## .where

`1.vision.yield.md` → the contract, `del`
