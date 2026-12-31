# F67 — a cron runs once at wake

- **fork**: the blind review found an old invariant (a run never overlaps its last) and `g006` (one run
  per tick) silent on a box that wakes after missed ticks. (a) run once per missed tick, in
  order; (b) run once at wake, the rest skipped and recorded; (c) run naught until the next tick
- **taken**: (b). one run at wake catches up the work, and one run at a time stays true; the missed ticks land in the run
  ledger as one `skipped` record that says how many, so a `PT1M` cron on a box asleep for a week writes one line, not 10080
- **rework**: clean — the asleep-box case of `i005` and the text of `g006`
- **confidence**: 75% — (c) suits a cron whose work is only worth it at its exact time; such a cron
  could opt out later
- **where**: `[i005]`, `g006`, `g005`
- **verdict**: best-guessed 2026-12-10, at the consolidation
