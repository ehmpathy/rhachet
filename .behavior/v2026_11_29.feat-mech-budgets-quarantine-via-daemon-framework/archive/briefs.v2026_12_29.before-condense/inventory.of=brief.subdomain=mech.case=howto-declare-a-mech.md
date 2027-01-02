# brief: howto.declare-a-mech

- **path**: `briefs/behavior/domain=roles.mech/howto.declare-a-mech.md`
- **teaches**: the author's path, from need to a declaration in the role's build:
  - pick the kind by the decomposition: is it the work (a skill), or a trigg (a brain event, a
    schedule, or a source; or a skill that leaves a process alive, a keeper)
  - write the trigg's `invoke`; start from `budget.per.default`; raise a key only with a measured `reason`
  - prefer a cron or a sock over a keeper, and say why when a keeper is the answer
  - read the generated `mech.yml` to confirm what a consumer will see
- **draws from**: `catalog.of=mech`; F48
- **status**: written. checked again against the real flags and `rhx init` output once they ship
