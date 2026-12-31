# F231 — a guard whose skill is not there is a guard that broke

- **amended 2026-12-30, by a peer review**: a guard that is an init file is read so too. its two openers, `no init "…" found` and `multiple inits found for "…"`, are beside the skill's two in one constant
- **amended by F244**: where a hook has no gate of its own, a cancel or a quarantine that `rhx` says is read by its words too
- **fork**: a guard's `invoke` has a typo, or a checkout has no such skill. `rhx` answers `✋ ConstraintError: no skill "…" found` and exits 2, which reads as "the guard said no". with a guard over every tool, no clone there can
  act, and no cure passes
  - (a) let the call through: a guard that is not there would guard naught
  - (b) a new kind in the manifest for it: an older dispatcher would meet a manifest it doesn't know
  - (c) read it as F207 reads a crash, by what `rhx` itself says
- **taken**: (c). a line of the guard's stderr that opens with `✋ ConstraintError: no skill "`, or with `✋ ConstraintError: multiple skills found for "`, is a break of ours: denied, named, and `mech cures` is asked.
  so the edit of its `mech.yml`, and `rhx init`, pass. that is so for both forms where the file is gone since the init, and for an old-form call with a typo. a typo in the `invoke` of an entry under `triggs` never gets this far: init
  skips that entry, and the guard it had before stays (F230)
- **why the text is safe to read**: both lines are written by one file, `findUniqueSkillExecutable.ts`. their openers move into one constant there, and a test runs the real `rhx` on an absent skill, through the dispatcher
- **the rung**: reuse, of F207's own read of that stderr
- **amends**: F207
- **rework**: clean · **revoke**: two-way
- **confidence**: 91%
- **where**: blueprint, contract 20, codepath b; usecase 8
- **verdict**: best-guessed 2026-12-30, from a peer review
