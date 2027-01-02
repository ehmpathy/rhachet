# F138 — a role's hooks are read from its build and from its `mech.yml`, and joined

- **amended by F244, F245**: a call is read by one operation, quotes and `--repo` among it; a hook that is in both places has the form `triggs`
- **amended by F235**: they are joined in `getLinkedRolesWithHooks`, so a repo with an `actors.yml` gets both too
- **amended by F230**: a role whose file can't be read keeps the hooks it had; an absent entry is proof only where the role reads well
- **fork**: hooks reach a repo by an import of the role's package today; `mech.yml` lists hooks too. which one wins?
  (a) the package; (b) `mech.yml`; (c) both are read, and one that is in both is one
- **taken**: (c). alike means the same role, event, and command, which is the key a `BrainHook` has today, so the sync's upsert
  makes them one with no new code
- **why**
  - a role published before this change has no `mech.yml`, so (b) would drop its hooks
  - a `repo=.this` role has no package, so (a) would never see its hooks
  - a hook in the older form (`bash …/x.sh`) can't be written in `mech.yml`, whose `invoke` is one `rhx` call; a role
    moves its hooks over one at a time
- **what follows**: `rhx init` names each hook still in the older form, and each compiles to the same manifest line as today
- **rework**: clean — one join, before the sync
- **confidence**: 85%
- **where**: `src/domain.operations/init/hooks/`; `[i015]`; usecase 18
- **verdict**: best-guessed 2026-12-29
