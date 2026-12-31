# F3 — a mech with no budget of its own runs under `mech.per`, and rhachet ships defaults

- **fork**: a skill, hook, cron, or sock with no budget of its own either (a) runs unwatched, (b) runs
  under a default budget, or (c) is refused until a budget is declared
- **taken**: (b). the default is the role's `budget.mech.per`; a role with no `mech.yml` falls under
  rhachet's own default `mech.per` and `mech.all`, declared in one place. a new skill is clamped
  from its first run, before anyone prices it. unwatched would leave every new mech free to starve
  the box; refused would break every role that ships no `mech.yml` today
- **rework**: clean — the default values are one table
- **confidence**: 75% — the two-layer default is settled by the wisher (`mech.per` = the default per
  mech); rhachet's default values are a measurement owed in research
- **where**: yield point 1; inventory `inv.any.nobudget`, `inv.any.new`; `case=11` [t3]
- **verdict**: `mech.per` as the default ruled by the wisher (2026-11-29); default values open
