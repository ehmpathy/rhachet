# i023 — no mech needs root

## .statement

naught in the mech framework needs root, at any time: not to install, not to set up a box once, not to
start a run, not to enforce a cap. a plain user installs rhachet and every mech works, or is refused by
name.

a cap this box cannot enforce without root is never accepted and left unenforced. the entry it sits on is skipped whole
and named with its fix, and its refusal never asks a human for root. `rhx init` exits 0 all the same
(`rule.forbid.blocks-on-enrollment`); the stop names the skipped entry until it is fixed.

## .baseline

- a fresh ubuntu box, a user with no sudo: `rhx init` installs each hook, cron, and sock, and every
  budget it accepts is enforced
- a key with no rootless enforcer on this box: `rhx init` skips its entry and exits 0, and says rhachet cannot cap
  this yet, the key named, with the fix to drop the key

## .boundary cases

- a kernel control the user manager does not delegate (`io`): no fix by a root drop-in; the key's entry is
  skipped and named until a rootless way exists
- a box where a person has delegated `io` on their own: the control may be used; it is never asked for
- a tool absent from a stock box: rhachet ships it, or does without; never `apt install`
- a setuid tool a stock box already ships: allowed, since no one is asked for root

## .break paths

- a doc or an error that says `sudo` · a cap accepted, then left unenforced on some boxes · a
  best-effort warn in place of a refusal

## .demo

owed: an entry with a cap this box cannot enforce, skipped and named at `rhx init`, which exits 0
