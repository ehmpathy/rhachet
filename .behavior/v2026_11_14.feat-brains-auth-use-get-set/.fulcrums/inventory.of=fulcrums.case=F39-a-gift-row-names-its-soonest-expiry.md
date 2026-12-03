# F39 — a gift row names the soonest expiry of its kind

## .the fork

- the vision draws one row per kind, `N saved · … · expires <date>`, with one date. a kind may hold
  resets that expire on different dates:
  - A. name the soonest expiry
  - B. name the latest expiry
  - C. one row per expiry, as the json groups them

## .taken

A. the soonest is the reset a human loses first if unspent, so it is the date that asks for action.
C breaks the vision's one-row-per-kind; B hides the reset that lapses first. the json keeps every
group apart (kind, usable, expiry), so a caller that needs each date reads it there.

## .rework — clean

B swaps `.sort()[0]` for the last element in `asGiftRowOfKind`; C restores the per-group rows.
one render function and its snap.

## .confidence — 80%

the spec names one date per row and never weighs a kind with two.

## .where

`src/domain.operations/brain/auth/account/asBrainAuthUsageTree.ts` (`asGiftRowOfKind`)

## .verdict — settled A by the driver, 2026-11-24 (clean rework; commander's order to settle clean fulcrums)

A stands. the soonest expiry is the reset a human loses first, so it is the date that asks for
action; the json keeps every expiry group for a caller that needs each date.
