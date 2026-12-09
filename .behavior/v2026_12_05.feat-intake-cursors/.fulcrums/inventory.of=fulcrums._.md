# inventory.of=fulcrums

| case | title | rework | status | confidence |
|---|---|---|---|---|
| F1 | the intake lives per clone, under `clones/serial=<uuid>/.intake/` | clean | ruled · per clone | 100% |
| F2 | an absent cursor reads every entry, as nheuron holds | clean | answered by the wish | 95% |
| F3 | consumers declare under `hooks.onIntake`, a sibling of `onBrain`, with a `slug` | clean | best-guessed | 80% |
| F4 | exit 0 acks every entry handed; any other exit acks naught | clean | best-guessed | 85% |
| F5 | the clone's pty wrapper records each delivered `say`; the capture drops the next exact match, once | clean | answered by the code's seat | 85% |
| F6 | the work builds on `origin/main` v1.55.1, after a rebase | dirty if skipped | answered by fact | 100% |
| F7 | "a test per consumer" = one fixture consumer per named kind, in core's suite | clean | answered by the wish's bounds | 90% |
| F8 | the intake domain glyph is 📥 | clean | best-guessed | 85% |
| F9 | the cli is `rhx clone intake get \| set`, not a top-level `intake` with `read` and `ack` | clean | ruled · S2, S3 | 100% |
| F10 | the code term is `cursor` (the wish's title), not `watermark` | clean | best-guessed | 70% |
| F11 | a stop outside a clone is told, as the vision asked | clean | taken as (b) | 90% |
| F12 | a say-ledger fault is traced, and the say still lands | clean | best-guessed | 75% |
| F13 | the consumer run is a communicator, proved with real child processes | clean | best-guessed | 80% |
| F14 | the intake finds a clone's dir through the actor domain's own op | clean | best-guessed | 80% |
| F15 | nitpicks weighed and kept, each with its own reason | clean | best-guessed | 75% |
| F16 | the intake ships on its day-file log and per-clone lock, with no seq cursor, spool, or livelock cap | clean | best-guessed | 70% |
| F17 | a reclaimed `history/` link is skipped with no stderr line, so the vision is amended | clean | best-guessed | 80% |
| F18 | the manifest wire keeps `timeoutSeconds`, and the no-serial notice stays | dirty (wire) · clean (notice) | best-guessed | 75% |
| F19 | the role-author and `clone say` journeys are proved below the cli | clean | best-guessed | 65% |
| F20 | v2 overwrites PR #920; the v1 intake contracts never ship | clean | ruled · wisher | 100% |
| F21 | the watch lives in the clone's own process, beside the pty | clean | answered by S6 | 90% |
| F22 | a dormant cursor wakes on the next growth, spawn, or operator set; never on a poll | clean | best-guessed | 75% |
| F23 | consumers are mech socks; this behavior builds on the mech contracts, released first | dirty if reversed | ruled · S11 | 100% |
| F24 | the clone publishes through a mech sdk call, not a spawn | clean | best-guessed · ask to mech | 65% |
| F25 | a position is kept per episode file | clean | answered by the repo's record | 90% |
| F26 | a cursor is declared by the role beside the sock it feeds, and is named by that sock | clean | best-guessed | 80% |
| F27 | one event per threshold cross; the default size is one exchange | clean | best-guessed | 75% |
| F28 | all four kinds ship now, in a closed set: `human`, `said`, `brain`, `tool` | clean | answered by S7, S8 | 80% |
| F29 | positions live in the clone dir, written under one lock | clean | best-guessed | 85% |
| F30 | rhachet core publishes into a sock; read as compatible with mech `[i036]` | dirty if ruled against | best-guessed · ask to mech | 70% |
| F31 | a clone rereads its cursor declarations at each episode birth | clean | best-guessed | 75% |
| F32 | a cursor with no `kinds` reads the whole exchange | clean | best-guessed | 85% |
| F33 | the cursor terms are bound to `brain`, scoped to the clone | clean | ruled · wisher | 100% |

F1, F3, F4, F9, F11, F16, F17, F18, F19 rule v1 seams that v2 retires (the day-file log, `hooks.onIntake`, the
Stop capture, `rhx clone intake`); each is superseded by F20–F30 and stays as the v1 record.
F2, F5, F8, F10, F12, F13, F14, F15 carry into v2 where their subject survives (the say ledger, the glyph, the
term `cursor`, a fault traced not raised).