# domain.term.reason: holder

## .etymology

the vision names it: "a scope is a holder". a scope HOLDS an account's token, so the file at the
scope is its holder.

rejected:

- `bind` / `assignment` — name the act of `use`, not the file it leaves behind
- `pin` — reads as a lock against change, where a holder is rewritten by the next `use` or `set`
- `slot` — taken: `account/slot/` is the keyrack side, where the parked token sits

## .evidence

- vision: "a scope is a holder"; case=4 (a spawn reads the nearest holder), case=13 (a holder
  outlives its clone)
- F24 → F31: a holder began as a dir set at spawn via `CLAUDE_SECURESTORAGE_CONFIG_DIR`, and became
  a token file set at spawn as `CLAUDE_CODE_OAUTH_TOKEN`; the word held across both shapes
