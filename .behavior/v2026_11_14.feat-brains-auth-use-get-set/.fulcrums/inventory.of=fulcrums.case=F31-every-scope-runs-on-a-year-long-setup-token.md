# F31 — every scope runs on a year-long setup token

## .the fork

- token kind
  - A. a year-long oauth token that never rotates (the kind `claude setup-token` mints)
  - B. the refresh token from an interactive `/login`: single-use, rotates on each refresh (the poc)
- how the token is minted
  - A1. stock `claude setup-token`: scope `user:inference` only
  - A2. rhachet's own pkce flow, claude code's client id: scope `user:inference user:profile`, expiry one year
- how a holder carries it
  - A. a copy of the token per holder, 0600 under `~/.rhachet/storage/`, set at spawn as `CLAUDE_CODE_OAUTH_TOKEN`
  - B. a holder holds only the account's email; spawn reads the token from the keyrack
- how `get` reads usage
  - A. the usage endpoint
  - B. the usage headers on a minimal inference call (no gift fields; spends a sliver)
- how `set` learns whose token it minted
  - A. the account record the mint leaves on disk
  - B. a profile read with the new token

## .taken

- token kind A — ruled by the wisher (S9). B forced one holder per account, rotation on read, races,
  accounts lost with dead clones, and an interactive login per account
- mint A2 — the spike (2026-11-23): A1's token is refused by the usage and profile endpoints (403,
  needs `user:profile`); A2 is granted both scopes for 365 days
- holder A: a spawn never waits on a keyrack unlock, and a copy sits at the same trust level as
  claude's own credentials file. B keeps one copy but makes every `claude` launch fail on a locked
  keyrack
- read path A — the spike: 200 with windows and the gift, on an A2 token
- identity B — the spike: A1's on-disk record named another account than the token's own

## .rework — dirty

the branch's built code rides the refresh token end to end: `set`, every read, and `use` at grove.
the rebuild replaces that path; it is no rename.

## .confidence — 85%

token kind, mint, read path, identity, and a clone on the token are each proven on one real seat
(`spike/setup-token/readme.md`). left open: whether the provider ever cuts a year-long token short
(q12), whether it still grants `user:profile` to claude code's client id later (q13), and a second
seat (F6).

## .where

`1.vision.yield.md` → the token; the mint; a scope is a holder; how `get` reads usage; identity
