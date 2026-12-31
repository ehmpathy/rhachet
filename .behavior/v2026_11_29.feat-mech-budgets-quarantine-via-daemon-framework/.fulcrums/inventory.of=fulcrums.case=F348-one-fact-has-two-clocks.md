---
rework: clean
revoke: two-way
---

# F348 — one fact has two clocks: `occurredAt` and `observedAt`

- **fork**: which times does an event's record have? (a) one, `at`; (b) both, when it happened and when it was set here
- **taken**: (b), and for each ledger record too
- **why**: a feeder that was down sets an hour's events at once; a keeper's kill at [time 1] is read at [time 2]. one `at` had to be one of the two, and its reader had to know which
- **best-guessed**:
  - an event's `occurredAt` is optional, on its line. its sender alone knows it, so with none it is null, and never ours in its place
  - one that is no iso stamp is refused, exit 2, `bad-time`: kept as null, its sender would never learn of it
  - what waits, and which is the oldest, is by `observedAt`, so no sender's clock can put its event first
  - a report's span is by `occurredAt`, and a day's file by `observedAt`, so files are only ever added to
- **what it costs**: some 48 bytes a record, within the most it had (F347)
- **amends**: F315, F340
- **confidence**: 94%: both words ruled for an event; a ledger record's, and the four above, best-guessed
- **where**: blueprint, contracts 9 and 12, "what a report costs"; `[g005]`, `[g007]`, `[i017]`
- **verdict**: ruled 2026-12-30, for an event
