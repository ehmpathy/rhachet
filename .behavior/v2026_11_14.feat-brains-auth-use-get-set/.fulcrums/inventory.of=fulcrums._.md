# inventory.of=fulcrums

| case | title | rework | status | confidence |
|---|---|---|---|---|
| F1 | clone and tree scope inject a pinned account at spawn via `CLAUDE_CODE_OAUTH_TOKEN` | clean | superseded by F24 at the vision rewind (S6), 2026-11-23 | 55% |
| F2 | `set` stores the oauth refresh token at keyrack reach = email | clean | ruled out by the wisher (S9), 2026-11-23: superseded by F31 | 85% |
| F3 | per-brain auth knowledge lives in a brain auth adapter off the brain command table; built as one deps context, the table lands with a second brain | clean | disputed — for the council; asks wisher (q6) | 70% |
| F4 | "saved resets" = the plan's banked reset grants | clean | best-guessed, asks wisher (q2) | 75% |
| F5 | `use` with no `--scope` refuses, no default | clean | answered by `rule.require.safe-by-default` (q3); reversible | 80% |
| F6 | verification uses two seats set aside for tests, in a test keyrack env | clean | open — for the commander at blueprint (S1) | 60% |
| F7 | the keyrack host manifest write lock is a host-scope mutex inside keyrack, over a fresh read | clean | best-guessed | 85% |
| F8 | a second `set` of a held account files the new login and reports `renewed`, not `unchanged` | clean | best-guessed | 75% |
| F9 | `use` writes no plan label for the target; the prior account's block keys never carry over | clean | best-guessed | 70% |
| F10 | a void guard op keeps the `assert*` prefix (33 in the repo) | clean | disputed — for the council | 85% |
| F11 | `account/slot/` is brain auth's one boundary to keyrack; no domain op imports the contract layer | clean | disputed — for the council | 75% |
| F12 | the husky timestamp hooks are practice-stamped; their fix is reseeded upstream | clean | disputed — for the council | 90% |
| F13 | `withRepoMutex.locksDir?` follows its peer knobs `waitMs?` / `leaseMs?` | clean | settled — the knob now sits on the root-neutral `withFileMutex`, which both mutexes wrap | 90% |
| F14 | an external json guard throws a named drift with the reply's keys, not an `.assure` | clean | disputed — for the council | 80% |
| F15 | the live usage-refusal test accepts a throttle as a refusal: not `ok`, not `unreadable` | clean | best-guessed | 80% |
| F16 | the `brains auth` verb registrars load eager; each verb's action loads its graph lazy | clean | disputed — for the council | 80% |
| F17 | `use` keeps the one-holder order; a kill mid-window costs one named re-login, never a write-ahead slot mutex | dirty | disputed — for the council | 75% |
| F18 | the toolchain bump in the worktree lands as its own `chore(deps)` commit, before the feature | clean | best-guessed | 85% |
| F19 | a lapsed signed-in token is never refreshed by `get` or `use`; an idle box waits for any claude session | clean | disputed — for the council | 70% |
| F20 | a `brains auth` json error rides the repo-wide `CliErrorJson` envelope, null keys and all | clean | disputed — for the council | 80% |
| F21 | a `set` write fault retries the keyrack write; the new login never stays on disk | clean | best-guessed | 85% |
| F22 | the shipped binary has no test route to the oauth endpoints; the live set, get, use journeys wait on real seats | clean | ruled by director, 2026-11-15 — A stands (S4) | 85% |
| F23 | a contended on-disk key-lock timeout is fixed upstream, never caught by its message in `withFileMutex` | clean | best-guessed — for the council | 75% |

| F24 | clone and tree scope are holder dirs, set at spawn via `CLAUDE_SECURESTORAGE_CONFIG_DIR` | clean | superseded by F31 (S9): a holder is a token file, set at spawn as `CLAUDE_CODE_OAUTH_TOKEN` | 75% |
| F25 | `get` reuses a live access token; it refreshes only a lapsed one | clean | moot under F31 (S9): a setup token does not refresh | 80% |
| F26 | parked accounts sit at env `all`, org `@all`, under the caller's default owner | clean | best-guessed — vision rewind (S6) | 70% |
| F27 | `del` plans by default, forgets a parked account, and refuses one in use | clean | best-guessed, asks wisher (q5) — vision rewind (S6) | 80% |
| F28 | a clone scope is named by its sigil: `--scope @:<slug>` | clean | best-guessed — vision rewind (S6) | 80% |
| F29 | the repo scope is kept, keyed by the git common dir | clean | best-guessed — S8 allowed a drop only if messy | 85% |
| F31 | every scope runs on a year-long token, minted by rhachet's own pkce flow with `user:profile`, copied to each holder; `get` reads the usage endpoint; identity by a profile read | dirty | the token kind ruled by the wisher (S9); mint, read path, identity, and a clone on it proven by spike (2026-11-23, one seat) | 85% |
| F30 | `get` orders by the weekly reset's point in the week, and keeps a dead account's week row | clean | best-guessed — S7 | 75% |
| F32 | `--auth` refuses under an env credential that outranks it; a holder yields to one | clean | best-guessed — case=14 is silent on it | 85% |
| F33 | `del` sweeps an account's copy at a gone checkout, rather than refuse on it | clean | best-guessed — case=13's note names no sweep | 80% |
| F34 | a clone holder is keyed by its ref alone, box-wide; `prune` sweeps the ref of each clone it reaps | clean | settled A by the driver, 2026-11-24 — no account lost on a slug collision | 70% |
| F35 | a clone scope may name a clone not yet spawned | clean | settled A by the driver, 2026-11-24 — case=4 [t0] names the clone before it runs | 75% |
| F36 | a keyrack write with no key in the shell names the ssh key, not the unlock | clean | settled A by the driver, 2026-11-24 — the cause is measured | 85% |
| F37 | a repo or tree scope outside git names the git checkout, never `--scope tree` | clean | settled A by the driver, 2026-11-24 — the vision's hint leads to a second refusal | 90% |
| F38 | the `del` json names its fields as `get` and `use` do | clean | settled A by the driver, 2026-11-24 — no caller parses it yet | 80% |
| F39 | a gift row names the soonest expiry of its kind | clean | settled A by the driver, 2026-11-24 — the date that asks for action | 80% |
| F40 | the usage read keeps its week as it reads, though a `get` never mutates | clean | settled B by the driver, 2026-11-24 — reworked after peer round i001 | 70% |
| F41 | a dead `secret?` input is dropped from the raw keyrack set ops | clean | settled A by the driver, 2026-11-24 — the field never reached the vault on main | 85% |

vision approved 2026-11-14 with F1–F5 ruled clean (S1). rewound 2026-11-23 for a skeptic's pass (S6); F2, F5, F9, F17, F19 are re-read against the new model at the blueprint.
