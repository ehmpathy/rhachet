# F1 — a bare quarantine del stays, as the extant contract has it

- **fork**: `rhx roles mech quarantine del --mech <slug>` either dels at once (a human's word is enough) or demands `--trial N` (N watched runs under every key first)
- **taken**: keep both, as `beav/feat-quarantine-860` (#888) already ships them: a bare `del` is plan by default and dels on `--mode apply`; `--trial N` runs the mech's fixed corpus case N times under watch and dels only if all stay under. the pester and every refusal name the `--trial 3` form first, so the measured `quarantine del` is the one a reader copies
- **rework**: clean — to refuse a bare `quarantine del` later is one flag check
- **confidence**: 80% — the wish names the trial form and never forbids the bare one; the extant snapshot (`roles.mech.acceptance.test.ts.snap`, case2 [t2]) proves the bare one is a shipped contract
- **where**: `1.vision.experience.case=_.md` cell `hum.del.notrial`; `case=8`
- **verdict**: superseded by F105 (2026-12-29): the bare `del` is the one form; no `--trial`
