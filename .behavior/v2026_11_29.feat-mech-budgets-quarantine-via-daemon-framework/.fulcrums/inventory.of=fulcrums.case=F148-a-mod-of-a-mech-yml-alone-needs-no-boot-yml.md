# F148 — a mod of a `mech.yml` alone needs no `boot.yml`

- **amended by**: F208, that `mech.yml` may say `keeper` too
- **fork**: today each mod dir must have a `boot.yml` with `of:`, or it is refused, and a refused mod fails its actors' boot. a
  consumer who only raises one budget writes `.agent/repo=.mods/role=<role>/mech.yml` and no more. (a) demand a `boot.yml`
  beside it; (b) let it stand alone
- **taken**: (b). a mod dir with a `mech.yml` alone is no brief mod: the brief side never sees it. where a `boot.yml`
  stands beside it, its `of:` says which role it is for. with none, it is the one linked role of that slug; where two repos
  ship that slug, the mod is not applied, and the stop names both, with `of:` as the fix
- **why**: the refusal text of a quarantine sends a person to write this very file. a file that then locks their brain out
  breaks the hard rule (`rule.forbid.blocks-on-enrollment`)
- **rework**: clean
- **confidence**: 85%
- **where**: `define.mech-yml-layers`; `[i021]`; the blueprint, `getAllRoleModEntries` and `getOneRoleModSpec`
- **verdict**: best-guessed 2026-12-29
