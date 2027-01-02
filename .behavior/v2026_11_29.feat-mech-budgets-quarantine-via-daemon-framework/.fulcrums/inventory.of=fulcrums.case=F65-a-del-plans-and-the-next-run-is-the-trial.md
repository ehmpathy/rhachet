# F65 — a del plans by default, and the next run is the trial

- **fork**: the blind review found an old invariant (a quarantine lifts only by a trial run under budget)
  and `g004` (`rhx roles mech quarantine del` exits 0 on a lift) at odds: does a del lift at once,
  or only after a trial? (a) del lifts at once, the trial is advice; (b) del runs the trial itself,
  inline; (c) del plans by default, `--mode apply` lifts, the next run is the trial, and a breach
  on that run re-quarantines at once
- **taken**: (c). the plan shows what would lift and why; `--mode apply` clears the marker; the
  next run of the mech, by any caller, is the trial. a breach on the trial re-quarantines with no
  count to three. the lift stands only through a clean trial
- **rework**: clean — the text of `i009` and `g004`, and `case=8`
- **confidence**: 70% — (b) is defensible: an inline trial proves the lift before any caller meets
  it. it was set aside because a trial needs the caller's real input, which the del does not have
- **where**: `[i009]`, `g004`; `case=8`
- **verdict**: superseded by F72 (2026-12-10): `case=8` runs the trial before the marker goes, and
  a bare `--mode apply` removes it at once
