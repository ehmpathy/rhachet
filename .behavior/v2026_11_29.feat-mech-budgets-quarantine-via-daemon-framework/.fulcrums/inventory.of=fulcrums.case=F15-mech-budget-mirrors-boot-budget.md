# F15 — a mech budget sits under `budget:` as in `boot.yml`, as a grouped tree

- **fork**: (a) a flat `budget: { cpu, wall, births, ram, live }`; (b) the grouped tree of the
  nheuron files, `pute.{cpu, ram}`, `time.{wall}`, `proc.{births, live}`, under the same
  top-level `budget:` key `boot.yml` uses
- **taken**: (b). the wisher kept the tree: the group names the kind of cost and so its unit, and a
  new key joins a group with no rename. what mirrors `boot.yml` is the top-level `budget:` key and
  its value rules: positive integers, 0 refused, digit groups honored via
  `asNumberFromDigitGroups` (`src/domain.objects/RoleBootSpec.ts:60-62`). `breach: { runs, window }`
  stays beside the budget, default `{ 3, 1h }`
- **reads**: the read count the nheuron files price as `cost.pute.reads` is measured into every
  ledger record but is not a budget key yet; it joins `pute` once its figures show it matters
- **rework**: clean — a parser shape before the parser ships; #884's parser moves its keys
- **confidence**: 85% — the tree is ruled; `reads` left out of the budget is the guess
- **where**: yield point 1; every case with a `mech.yml` excerpt; `case=3` marker
- **verdict**: the tree ruled by the wisher (2026-11-29)
