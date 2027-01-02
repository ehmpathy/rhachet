# F28 — a mod may grant a quarantined mech budget; only a trial dels the quarantine

- **amended by**: F208, a mod may also say that a package's skill is a keeper
- **fork**: a linked role's mech is quarantined. the caller may ask upstream, or shadow the role's
  `mech.yml` via `.agent/repo=.mods/role=<role>/mech.yml` and grant the mech more budget. does that
  mod del the quarantine? (a) a budget change dels the marker at once; (b) the marker stays until
  `rhx roles mech quarantine del --trial 3` passes under the new budget
- **taken**: (b). a raised number proves naught until a run fits it; the trial is the proof, as F1
  and `[i009]` already require for every `quarantine del`. the mod is the means, the trial the proof
- **the clamp**: each `budget.per.maximum`, the role's and the repo's, caps the mod (F93), so a mod above the repo's
  maximum in `.agent/budget.mech.yml` is still lowered to it. the hint names both files when the new value passes the clamp
- **rework**: clean — one branch in `quarantine del`
- **confidence**: 80% — the wisher named the mod path; whether it should del the quarantine alone is a guess
- **where**: yield `.how a quarantine pushes the fix`; `case=8`, `case=9`
- **verdict**: best-guessed that a budget change alone lifts no quarantine; the trial superseded by F105
  (2026-12-29): a plain `del` lifts it
