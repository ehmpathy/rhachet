# F41 — a dead `secret?` input is dropped from the raw keyrack set ops

## .the fork

- `setKeyrackKeyHost` (exported raw from `src/contract/sdk.keyrack.ts`) and `setKeyrackKey` took
  `secret?: string | null`. on main, `setKeyrackKeyHost` never read it: the secret came only from the
  mech, so a value a caller passed was dropped with no word. this branch supplies a held value via
  `context.mech.question`, and removed the field:
  - A. keep it removed: a consumer who passes `secret` meets a type error
  - B. restore it as an optional field, marked deprecated and ignored, until a major
  - C. restore it and honor it

## .taken

A. the field never did what its name said, so a consumer who passed it already had a defect: their
value never reached the vault. a type error surfaces that defect at compile time; B keeps the silent
drop alive. C adds a second path for a secret to enter, beside the mech, for no asked need. the
documented path, the sdk's `keyrack.set`, never took `secret` and is untouched.

## .rework — clean

B is one optional field on two inputs, with a `@deprecated` note.

## .confidence — 85%

the field was provably dead on main; the only cost is a compile break for code that was already
wrong.

## .where

`src/domain.operations/keyrack/setKeyrackKeyHost.ts` · `src/domain.operations/keyrack/setKeyrackKey.ts` ·
`src/contract/sdk.keyrack.ts`

## .verdict — settled A by the driver, 2026-11-24 (clean rework; commander's order to settle clean fulcrums)

A stands, for the reason under `.taken`. first raised as an open question in
`review/self/for.5.1.execution.from_vision._.has-pruned-backcompat.md`.
