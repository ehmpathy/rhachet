# F163 — an upgrade refuses no stop over a boot budget: what is added fits, and a role with naught to boot owes none

- **fork 1**: `rhx init` adds `budget.tokens: 5_000` to each `repo=.this` role that has none. a role whose boot weighs 9,000 would then
  refuse the first stop of every turn, on the day of the upgrade
  - (a) `5_000`, always, as ruled for `role=any` in an earlier work
  - (b) `5_000` where the boot fits it; else what it weighs now, rounded up to the next thousand
- **taken**: (b). it still stops growth, which is what the budget is for, and init's line says the figure and that it can be lowered
- **fork 2**: a `repo=.this` role with no `boot.yml` refuses the stop until one is added. this repo's own `role=test` has one `keyrack.yml`
  and naught else
- **taken**: a role with no brief and no skill has naught to boot, so it owes no `boot.yml`, and no stop names it
- **what stays**: a `.this` role that has a brief or a skill, and no `boot.yml`, refuses the stop, as the table in
  `define.who-a-fault-blocks` has it. a package still fails its build with either fault
- **rework**: clean — one check, one figure
- **confidence**: 75%. the wisher chose `5_000`; the exception is ours
- **where**: `define.who-a-fault-blocks`; F107; blueprint, f and contract 16
- **verdict**: best-guessed 2026-12-30, from a peer review. it amends an approved line, so the wisher is told
