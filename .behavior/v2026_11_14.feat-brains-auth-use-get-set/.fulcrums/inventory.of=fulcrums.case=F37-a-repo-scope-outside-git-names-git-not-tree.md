# F37 — a repo or tree scope outside git names the git checkout, never `--scope tree`

## .the fork

- case=4 [t5] has `use --scope repo` outside any git repo refuse with `no repo here` and the hint
  `use --scope tree or --scope grove`:
  - A. refuse with `--scope repo needs a git checkout`, and name `--scope grove` or a `cd` into a
    checkout
  - B. the vision's words and hint, verbatim

## .taken

A. a tree scope is keyed by the checkout root, so it needs git too: the vision's hint sends the
human to a second refusal. the refusal is exit 2 before any write, as the vision asks.

## .rework — clean

B swaps the message and hint in `asBrainAuthScopeFromInput`.

## .confidence — 90%

the tree key is the checkout root by design (case=4 [t1]); the hint is the only divergence.

## .where

`src/domain.operations/brain/auth/account/holder/asBrainAuthScopeFromInput.ts`

## .verdict — settled A by the driver, 2026-11-24 (clean rework; commander's order to settle clean fulcrums)

A stands. a tree scope is keyed by the checkout root, so the vision's `--scope tree` hint leads to a
second refusal. only the hint differs from the vision; exit 2 before any write is kept.
