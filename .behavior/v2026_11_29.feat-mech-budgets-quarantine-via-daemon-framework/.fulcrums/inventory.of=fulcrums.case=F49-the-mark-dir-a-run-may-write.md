# F49 — the mark dir a run may write

- **fork**: a skill that debounces (`howto.debounce-a-skill`, `case=16`) needs a small file that
  survives between runs, under a lock. where? (a) `RHX_MECH_MARK_DIR`: a dir rhachet findserts per
  role, per tree, gitignored, mode 0700, and passes in the env of every run; (b) the role picks its own
  path (an xdg dir in the home, `/tmp`); (c) the mark sits in the sock's event ledger dir
- **taken**: (a), best-guessed. one known path per role per tree, so two trees never share a count,
  and the dir is reaped with the role. (b) scatters data outside the tree, where no reaper and no
  reviewer looks. (c) couples a cron and a hook to a sock they do not have
- **rework**: clean — one env name and one findsert
- **confidence**: 70% — the name, the grain (per tree, versus per clone), and whether a mark dir
  needs a byte cap are each unchecked
- **where**: `howto.debounce-a-skill`; `case=16`; yield q27
- **verdict**: ruled 2026-12-03 — (b) for now: each role picks its own path. a standard mark dir is
  a followup (`.dream/v2026_12_03.feat.a-standard-mark-dir-per-role.md`). superseded 2026-12-28 by
  F85: the standard dir ships in this behavior
