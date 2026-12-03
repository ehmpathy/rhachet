# F26 — parked accounts sit at env `all`, org `@all`, under the caller's default owner

## .the fork

- A. env `all`, org `@all`, no owner by default — the human's own keyrack (`sdk.keyrack.ts:117`,
  `owner ?? null`); `--owner` overrides
- B. env `prep`, org `@all`, owner `ehmpath` (the poc, for compat with another tool)

## .taken

A. a brain account is no deploy env, so `prep` misnames it. an account a human logs in is the
human's. compat with a tool outside rhachet is no reason (seed S6).

## .rework — clean

three constants and one default.

## .confidence — 70%

a clone's keyrack differs from its human's; whether `use` from a clone must read the human's owner
is unprobed.

## .where

`1.vision.yield.md` → the contract, keyrack placement
