# F27 — one event per threshold cross; the default size is one exchange

- **fork.** how matched exchanges become events
  - (a) one event per exchange, always
  - (b) one event per batch, cut when the backlog crosses `threshold.size` or `threshold.time`
- **taken.** (b), default size 1 and no time, which is (a) for a cursor that declares naught. the wisher asked to be told when a filter crosses a time or size threshold (S7); the event is that notice, so no second channel is needed. a catch-up after dormancy cuts batches of `threshold.size` too
- **rework.** clean
- **confidence.** 75%: the size unit (exchanges, not bytes) is a guess
- **where.** `g001`, `g002`, `case=5`
- **verdict.** open
