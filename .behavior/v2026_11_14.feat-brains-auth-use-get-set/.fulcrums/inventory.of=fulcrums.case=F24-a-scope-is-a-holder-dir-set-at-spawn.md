# F24 — clone and tree scope are holder dirs, set at spawn via `CLAUDE_SECURESTORAGE_CONFIG_DIR`

## .the fork

- A. each scope is a holder: a login file in a dir of its own, which claude reads via
  `CLAUDE_SECURESTORAGE_CONFIG_DIR` set at spawn. the account moves into it (one holder)
- B. inject a minted access token at spawn as `CLAUDE_CODE_OAUTH_TOKEN` (the poc's F1)
- C. grove scope only

## .taken

A. the refresh token keeps one holder, so no race. the clone keeps a live login for as long as it
runs, where B's access token lapses in hours. C forgoes parallel spend across seats, which is the
why at its fullest.

## .rework — clean

the scope name and the cli flag hold under any mechanism; only the spawn env differs.

## .confidence — 75%

unprobed: whether a live clone can take a new holder without respawn (q2), and where a tree holder
should live (q1).

## .where

`1.vision.yield.md` → the model, the skeptic's pass. supersedes F1.
