# F85 — a mech's dir is the `.agent/.cache` dir of its skill

- **fork**: which dir does `iron.disk.size` count and confine to? (a) `RHX_MECH_MARK_DIR`, coined in
  F49; (b) a path each role picks; (c) `.agent/.cache/repo=<repo>/role=<role>/skill=<skill>/`, which
  suppliers use already
- **taken**: (c), made formal. four suppliers follow it on the commander's box: the driver, the
  reviewer, the mechanic, and rhachet itself (`repo=rhachet/skill=clone-say`, no role)
- **what formal adds**:
  - rhachet creates it before the run, mode 0700, and passes its path in the run's env
  - a hook, cron, or sock uses the dir of the skill it invokes, so two triggers of one skill share it
  - a keep's is `keep=<slug>` in place of `skill=<skill>`
  - it leaves with its role, at `rhx init`
- **the catches**:
  - it sits in the worktree, so the cap is per worktree: `'GiB 5'` across 30 worktrees may reach 150
  - it is a cache: a worktree that is removed takes it along. a ledger that must outlive its worktree
    needs a dir apart from the worktree, as rhachet's own have: on the box, at `~/.rhachet/` (F122)
- **open**: does a role get a per-clone dir too, and how would it ask? best guess: not in this pr
- **rework**: clean — one path function, one env name
- **confidence**: 90% for the path (the wisher's); 70% for the trigger and keep rules
- **where**: `1.vision.yield.md`; `howto.debounce-a-skill`; `case=16`
- **supersedes**: F49, and its dream
- **verdict**: the path ruled 2026-12-28 (S105); the env name, the keep form, and the reap best-guessed
