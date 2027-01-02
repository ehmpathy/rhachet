# F57 — one proc.live cap, three responses

- **fork**: three invariants said one rule from three kinds: a skill's `proc.live` cap (`i010`), a
  cron's run never overlaps its last (`i016`), a sock runs one event at a time, per entry and per recipient (`i038`; F121). (a)
  merge into `i010`, with each kind's response at the cap a boundary case; (b) keep three
- **taken**: (a). one cap; a cron and each sock entry are the case `proc.live: 1`. the kind changes
  only the response: a skill start is refused and struck, a cron tick skipped and recorded, a sock
  event left `kept` for the live run's successor
- **rework**: clean — each retired id points to `i010` from `.archive/archive._.md`
- **confidence**: 100% — ruled by the wisher (merge M1 of `appendix/proposal.constraints-collapsed.md`)
- **where**: `[i010]`; `.archive/archive._.md` `.merged`
- **verdict**: ruled 2026-12-03 — (a)
