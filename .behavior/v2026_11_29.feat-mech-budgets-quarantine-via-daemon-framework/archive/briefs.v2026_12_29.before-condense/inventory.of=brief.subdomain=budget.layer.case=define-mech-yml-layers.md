# brief: define.mech-yml-layers

- **path**: `briefs/behavior/domain=roles.mech/define.mech-yml-layers.md`
- **teaches**:
  - the source and its render: the role's build declares each mech; the role's `mech.yml` is
    generated from it, in full for every hook, cron, and sock, and for a skill only where it
    carries a budget or `keeper`
  - the consumer's files: the repo's opt-in `.agent/budget.mech.yml` (written by hand, never by `rhx init`, sparse) and
    a mod under `.agent/repo=.mods/` (sparse)
  - the layers: `budget.sum` (the live sum), `budget.per.default` (what a mech gets where it
    sets none), `budget.per.maximum` (what no one mech passes, where it sets none too), a named entry
  - the rule: a limit exists only where someone wrote one; per key, the first layer that sets it wins (the entry, its
    skill, the role's default, the repo's); only the maximum takes the lower of the role's and the repo's; a part never
    outgrows its whole. only a mod may raise a role's budget, and a mod never dels a quarantine
  - a broken budget value is ignored alone, and the next layer's binds; the maximum still caps
  - a mod that names no entry is not applied; `rhx init` goes on, and the stop names it
- **draws from**: invariants i003, i005, i004, i009; guarantee g001; F48
- **status**: owed.now
