# inventory.of=invariant — subdomain=keyrack.aws-sso-device-login

## .axes

- `case` = `i$nnn-$slug` — each invariant of a device-code sso login that keyrack runs itself

## .census

4 invariants

## .index

| case | governs |
|---|---|
| i001-one-code-per-session-per-box | the device login of an sso session |
| i002-one-ask-per-interval | the device login of an sso session |
| i003-no-secret-outlives-its-login | the device login, its client registration |
| i004-a-claim-is-cleared-only-once-stale | the login slot of an sso session |
