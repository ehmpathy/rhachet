# F100 — a `.this` role writes its `mech.yml` by hand

- **fork**: a published role declares triggs in its build, and `mech.yml` is generated. a role under
  `.agent/repo=.this/` has no build, so it can declare none; `getLinkedRolesWithHooks` skips `repo=.this` for that
  reason. (a) `.this` roles get skills alone; (b) a `.this` role gets a build; (c) its `mech.yml` is written by
  hand, beside its `boot.yml`
- **taken**: (c). the same file, the same keys: a published role's is generated, a `.this` role's is the source
- **why**: `boot.yml` already works this way: hand-written, read as is. the frame needs no second form, and a hook,
  a cron, or a sock of a repo's own is one entry in a file the repo already has beside its skills
- **what follows**
  - a `.this` role registers hooks, crons, socks, and keeps; `rhx init` installs them as any role's
  - a hook there writes `source: onStop`, as every `mech.yml` does
  - `rhx init` writes a default `mech.yml` for a `.this` role with skills and no file, and never overwrites one
- **rework**: clean — no `.this` role declares a trigg today
- **confidence**: 85%
- **where**: the yield, point 0; `RoleTrigg`; the mech catalog; `[i015]`, `g001`
- **verdict**: open; the need is the wisher's (S120), the form is best-guessed
