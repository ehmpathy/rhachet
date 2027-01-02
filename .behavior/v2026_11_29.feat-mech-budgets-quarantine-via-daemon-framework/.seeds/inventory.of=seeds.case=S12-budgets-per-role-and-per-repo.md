# S12 — budgets per role, and one repo file that clamps every role

## .said

what? wouldnt it be _per role_ ? probably, set them _per role_ and also read one .agent/mech.yml which allows to clamp further down across all roles, which only really reads mech.per and mech.all ; knawmean?

that way each repo can set a budget, as well as each role

## .settled

each role sets its own `mech.all`, `mech.per`, and named mechs in its `mech.yml`. one repo file,
`.agent/mech.yml`, clamps every role further down; it reads only `mech.per` and `mech.all`. so a
role and a repo each set a budget, and rhachet's own default applies only where neither does.

## .landed

| where | what |
|---|---|
| `.fulcrums/` | F20 |
