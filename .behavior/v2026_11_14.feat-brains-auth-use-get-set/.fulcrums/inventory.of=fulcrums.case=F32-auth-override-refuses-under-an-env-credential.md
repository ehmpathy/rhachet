# F32 — `--auth` refuses when the caller env holds a credential that outranks it; a holder yields to one

## .the fork

- `--auth <email>` with `ANTHROPIC_API_KEY` (or an unmarked `CLAUDE_CODE_OAUTH_TOKEN`) set in the
  caller env:
  - A. refuse before the spawn, and name the key to unset
  - B. strip the caller's credential from the clone's env, so the override lands
  - C. spawn anyway; the clone runs on the caller's credential
- a holder's token (no `--auth`) under the same env:
  - A. the caller's credential wins; naught is placed (as `use` already refuses for case=8)
  - B. the holder's token wins; the caller's key is stripped

## .taken

override A: the human named an account, and C would run the clone on another with no word; B
deletes a key the caller set on purpose, with no word either. A says why, in the same words `use`
already prints for case=8, and the fix is one `unset`.

holder A: a caller who sets a credential in their env means it, for every spawn from that env; a
holder is the box's default and yields. `use` already refuses to write a holder that would not land.

## .rework — clean

one branch in `getOneBrainAuthTokenForSpawn`, one in `asBrainCliSpawnEnv`.

## .confidence — 85%

case=14 names lapsed, revoked, and not parked; it does not name an outranked override.

## .where

`src/domain.operations/brain/auth/account/getOneBrainAuthTokenForSpawn.ts` ·
`src/domain.operations/enroll/asBrainCliSpawnEnv.ts`
