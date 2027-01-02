# F66 — a proc.live strike lands only on a skill or hook

- **fork**: the blind review found an old invariant (a breach of its own budget is one strike) and
  another (a run past `proc.live` is refused) at odds on whether the refusal strikes. (a) every
  refusal at `proc.live` strikes, for every kind; (b) a refusal strikes only a skill or a hook,
  whose caller chose to start it; a cron tick is skipped and a sock event left `kept`, both
  unstruck
- **taken**: (b). a skill or hook start past the count is a caller that broke the cap; a cron tick
  or a sock event past it is the os or a publisher at its normal pace, so a strike there would
  quarantine a healthy mech
- **rework**: clean — one boundary case in `i008` and the kind lines of `i005`
- **confidence**: 80% — a skill called in a tight loop by a hook could rack up strikes it did not
  earn; that edge waits on criteria
- **where**: `[i008]`, `[i005]`; F57
- **verdict**: best-guessed 2026-12-10, at the consolidation. amended 2026-12-30 by F157: a hook waits for room, and is not struck
