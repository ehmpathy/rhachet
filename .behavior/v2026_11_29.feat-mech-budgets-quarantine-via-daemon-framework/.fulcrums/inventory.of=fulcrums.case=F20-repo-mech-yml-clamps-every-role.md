# F20 — a repo's `.agent/mech.yml` clamps every role

- **amended by F296**: that file may cap a trigg too, over every role and skill on it
- **amended by F295**: a key with no layer in front is the maximum
- **fork**: how a repo's budget meets a role's. (a) the repo file overrides the role; (b) the repo
  file clamps: per key, the lower of the two wins; (c) the repo file refuses a role above it at init
- **taken**: (b). per key, a run's budget is the lower of its role's value (the mech's own budget, else the
  role's `mech.per`) and the repo's `mech.per`. a role ships with no knowledge of each repo that
  enrolls it, so a role above the repo is clamped, never refused; `roles mech cost` names each key
  the repo clamped
- **the repo's `mech.all`**: sums every live run of every role in the repo, at one instant; each
  role's own `mech.all` sums that role's runs alone. a run must fit both
- **the repo file reads only** `budget.mech.per` and `budget.mech.all`; a named mech or a section
  there is refused at `rhx init`, since a mech's own figure belongs to the role that owns it
- **defaults**: rhachet's default applies only to a key neither the role nor the repo sets
- **rework**: clean — one more file read before the min; the watcher sees one resolved budget
- **confidence**: 80% — the clamp is ruled; "the lower wins, never refused" is the guess
- **where**: yield point 1; dimensions axis M; `case=10`, `case=12`
- **amended 2026-12-29 (F93, S154)**: per key, the first layer that sets it wins: the skill's own, the role's
  `budget.per.default`, then the repo's. only `budget.per.maximum` takes the lower of the role's and the repo's. rhachet
  ships no default. a named mech in the repo's file, now `.agent/budget.mech.yml`, is ignored and named; `rhx init` exits 0
- **verdict**: the two files ruled by the wisher (2026-11-30); the clamp rule superseded by F93 and S154
