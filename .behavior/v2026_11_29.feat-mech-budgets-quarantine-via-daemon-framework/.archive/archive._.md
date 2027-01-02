# archive

artifacts of the stateful daemon framework: one supervisor per git common dir that owned every
cron's clock and every sock's socket, started by `rhx daemon set`. F47 retired it: the os wakes each
cron and each tree's sock, every run is a short `rhx`, and every fact lives on disk.

| artifact | what it declared | what replaces it |
|---|---|---|
| `i018-rhachet-starts-naught` | no boot or init starts a mech; only `rhx daemon set` does | `rhx init --crons --socks` writes the os units, a peer of `--hooks` |
| `i019-a-mech-is-set-only-by-its-own-role` | only a role's own skill may `set` its cron or sock | no runtime set exists; a role's mechs install with the role |
| `i026-the-supervisor-owns-the-clock-and-the-subscriptions` | the supervisor owns every timer and listener | the os owns them: a timer unit per cron, a socket unit per tree sock |
| `case=6.cron-run-under-the-framework` | the cron demo, with the supervisor's start, death, and log | a cron demo under an os timer (owed) |
| `define-daemon-framework` | the planned brief on the supervisor | `howto.debounce-a-skill`, and the cron and sock catalogs |

kept, not archived: `g006` (one run at a time) · `case=7` (a role's own daemon is refused, now with
no framework daemon either).

## .merged

constraints that restated one rule from a second angle. each id resolves to its survivor.

| artifact | merged into | why one rule |
|---|---|---|
| `i016-a-cron-run-never-overlaps-its-last` | `i010` | one `proc.live` cap; a cron is the case `proc.live: 1`, and its skip is the response at the cap |
| `i038-a-copy-runs-one-event-at-a-time-oldest-first` | `i010` | each sock copy is the case `proc.live: 1`; its wait in the ledger is the response at the cap |

## .the wish as first written

| artifact | what it had | what replaces it |
|---|---|---|
| `0.wish.md` | the wish, which asked for a daemon framework | `0.wish.md` at the route root, rewritten to the decided design |
| `0.wish.appendix.fulcrum-drift.md` | each place a decided fulcrum moved the design away from the first wish | the rewritten wish |
