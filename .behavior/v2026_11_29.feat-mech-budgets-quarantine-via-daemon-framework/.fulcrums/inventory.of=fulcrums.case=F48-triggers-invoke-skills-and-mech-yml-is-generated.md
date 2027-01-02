# F48 — triggers invoke skills, and a role's mech.yml is generated from its build

- **fork**: where a hook, cron, sock, or keep is declared, and what `mech.yml` lists. (a) `mech.yml`
  is hand-written and declares every mech, with a bash `run`; (b) the role's build declares each, and
  `mech.yml` carries only sparse overrides; (c) the build declares each, and the role's `mech.yml` is
  generated from it in full, while a consumer's mod is sparse
- **taken**: (c). a hook, cron, and sock are triggers, and each names the skill it invokes, never a
  bash line. the build is the one source, so naught drifts; the generated file lists every trigger
  and keep, so a role's mechs are observable to its consumer, hooks included; a mod names only what
  it changes
- **rework**: clean — the declaration sections of the catalogs and the howtos; no code yet
- **confidence**: 92% — the wisher set both halves; the exact render path of the generated file
  (beside `skills/` in the linked role dir) is my guess
- **where**: `catalog.of=mech._.md` `.declaration`; the cron and sock catalogs; every howto
- **verdict**: ruled by the wisher, 2026-12-02. superseded in part by F89: an entry names its skill and
  params in one `invoke`; what fires it, a `filter`, and a `budget` sit beside it
