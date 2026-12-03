# requirement: `rhx brains auth set` keeps the credential in the keyrack, never printed or committed

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

`rhx brains auth set` stores a brain account's credential in the keyrack for later use. no verb of
`rhx brains auth` prints a credential value to stdout or stderr, and none writes one to a file under
the repo.

## .clamp

built under `.behavior/v2026_11_14.feat-brains-auth-use-get-set/`, on the year-long token model:

- `src/domain.operations/brain/auth/account/claude/getOneClaudeTokenMinted.ts` — rhachet's own pkce
  mint: one browser approval, a listener on 127.0.0.1, and the token only in the exchange body and
  reply, never a url, argv, or log
- `src/domain.operations/brain/auth/account/setBrainAuthAccount.ts` — the minted token names its
  account by a profile read, then goes to the keyrack only; the record it writes holds who the
  account is and its lapse date, never the token
- `src/domain.operations/brain/auth/account/holder/setBrainAuthHolder.ts` — a scope's copy lives
  under `~/.rhachet/storage/brains.auth/`, mode 0600, outside every repo
- `src/domain.operations/brain/auth/account/slot/setBrainAuthSlotToken.ts` — the token reaches the
  vault through the mech's `question` seam, never stdin, argv or a log
- `src/domain.operations/keyrack/adapters/mechanisms/mechAdapterReplica.ts` — honors that seam;
  clamp `mechAdapterReplica.test.ts` [case3], red without the fix and green with it, 2026-11-14
- every render (`asBrainAuthUsageTree`, the set and use trees) reads domain objects that hold no token
- `src/domain.operations/keyrack/setKeyrackHostManifestHosts.ts` — every host entry is filed under
  the host mutex over a fresh read, so a token one process files is never dropped by a peer's write;
  clamp `setKeyrackKeyHost.integration.test.ts` [case12], red on the stale read, green with the fix

## .proof

owed — a test that runs `set`, `get`, and `use` and asserts no token value appears in their output
or in any file under the repo, and that the credential is readable from the keyrack afterward.

partial, held today:

- `src/domain.operations/brain/auth/account/slot/setBrainAuthSlotToken.integration.test.ts` — a
  token filed at an account's reach reads back whole from the real keyrack in a temp home, and a
  re-filed one replaces it
- `src/domain.operations/brain/auth/account/setBrainAuthAccount.integration.test.ts` and
  `getAllBrainAuthUsage.integration.test.ts` — the ops over a fake provider; the token lands in the
  keyrack, and the snapped trees and json carry no token label
- `src/domain.operations/brain/auth/account/claude/getOneClaudeTokenMinted.integration.test.ts` —
  the mint's listener and exchange: a decline, a forged state, no approval, a code the provider
  does not know, and the url handed to the caller
- `blackbox/cli/brains.auth.acceptance.test.ts` [case12] — the built cli over two tokens parked by a
  real `keyrack set` in a temp home: `use` (tree and json), `get`, and `del` each assert neither
  token appears in their output; `clone.prune.acceptance.test.ts` [case5] asserts the same of a
  prune whose copy sweep faults
- still owed: the real `set` itself (it needs a browser approval on a real seat), and a sweep of
  the repo's files for a token after it

## .merge gate

the pr that ships `brains auth set` (#760) does not merge to main while the real mint above is
owed. the gate is held by the 5.3 handoff to the foreman (wall 1, F6), which names this entry; only
the wisher may lift it, by name, in this entry.

## .source

the wisher, 2026-11-14, wish `.behavior/v2026_11_14.feat-brains-auth-use-get-set/0.wish.md`
(task ehmpathy/rhachet#747), `.done when`.
