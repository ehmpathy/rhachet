# F14 — the mech verbs mirror `roles cost`

- **fork**: where the read verbs live. (a) `rhx roles mech cost | quarantine | statistics | ledger`,
  under `roles` as `rhx roles cost` is; (b) a new root `rhx mech …`; (c) `rhx role mech …`, singular
- **taken**: (a). the wisher set the root to whatever mirrors boot cost, and boot cost is
  `rhx roles cost` (`src/contract/cli/invokeRolesCost.ts:245`); the #888 verbs already sit at
  `roles mech quarantine`
- **the four verbs**: `cost` (budget beside measured p95 and max), `ledger` (the records, `--follow`
  to stream), `statistics` (ranks cost per clone, mech, or role), `quarantine get|del`
- **rework**: clean — a rename of a subcommand before it ships
- **confidence**: 80% — `statistics` versus `stats` is the open word
- **where**: yield `.the verbs`; `case=13`
- **verdict**: root settled by the wisher (2026-11-29); verb set best-guessed
