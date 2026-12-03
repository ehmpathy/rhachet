# F28 — a clone scope is named by its sigil: `--scope @:<slug>`

## .the fork

- A. `--scope grove | tree | @:<slug>` — one flag; a clone scope is the clone's address
- B. `--scope clone --clone @:<slug>` — two flags, the second required only with the first

## .taken

A. it designs out two invalid inputs B must refuse: clone scope with no clone, and a clone named
with another scope (`rule.prefer.prevent-over-correct`). `@:` already means a clone in this repo
(`define.address-sigils`), so the form teaches itself.

## .rework — clean

one flag parse.

## .confidence — 80%

a `--scope` value of mixed kinds (two keywords, one address) is unusual; a reader may expect a fixed
enum.

## .where

`1.vision.yield.md` → the contract
