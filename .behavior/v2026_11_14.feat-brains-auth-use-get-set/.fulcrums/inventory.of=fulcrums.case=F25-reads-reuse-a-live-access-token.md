# F25 — `get` reuses a live access token; it refreshes only a lapsed one

## .the fork

- A. each holder keeps the access token and its expiry beside the refresh token; `get` refreshes
  only when the access token has lapsed
- B. every `get` refreshes every parked token (the poc)

## .taken

A. each refresh is a rotation, and a rotation not written back strands the account. A pays that
risk once per access-token lifetime; B pays it on every read, for every account.

## .rework — clean

the stored secret grows one field; the read path gains one branch.

## .confidence — 80%

unmeasured: the access token lifetime, and whether the usage endpoint accepts an access token
minted hours ago (q3).

## .where

`1.vision.yield.md` → the model, "reads do not spend tokens"
