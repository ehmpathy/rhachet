# F36 — a keyrack write with no key in the shell names the ssh key, not the unlock

## .the fork

- the vision's `set × keyrack locked` and `del × locked` cells name `rhx keyrack unlock` as the fix.
  a keyrack slot write needs the manifest identity (the ssh key the keyrack was made with); the
  daemon unlock gates only a token read:
  - A. refuse a write by the cause it has: no key in the shell opens the keyrack; load it with
    `ssh-add`, then retry. a read of a shut slot still names `rhx keyrack unlock`
  - B. name `rhx keyrack unlock` for every keyrack refusal, as the vision cells read

## .taken

A. a hint that names `unlock` for a write would send the human to a command that does not cure it:
the unlock succeeds and the write refuses again. `set` and `del` check the identity before the mint
or the forget, so naught is minted that cannot be parked. `get`, `use`, and a spawn read a token, so
they name the unlock (`asBrainAuthSlotUnlockHint`).

## .rework — clean

B swaps one hint string in `getOneBrainAuthSlotManifest`.

## .confidence — 85%

the cause is measured in the keyrack code; the vision cell predates the split of read and write.

## .where

`src/domain.operations/brain/auth/account/slot/getOneBrainAuthSlotManifest.ts` ·
`src/domain.operations/brain/auth/account/slot/asBrainAuthSlotUnlockHint.ts`

## .verdict — settled A by the driver, 2026-11-24 (clean rework; commander's order to settle clean fulcrums)

A stands. the cause is measured in the keyrack code: a write needs the manifest identity, and an
unlock does not supply it. B's hint names a command that succeeds and leaves the write refused.
