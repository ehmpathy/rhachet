# F23 — `rhx init` writes the repo's `.agent/mech.yml`, and never overwrites it

- **fork**: (a) rhachet ships a hidden default budget; (b) `rhx init` writes the default into
  `.agent/mech.yml`. **taken**: (b), ruled by the wisher (2026-11-30). `rhx upgrade` runs `rhx
  init`, so every repo gets it
- **the guess**: a findsert. init writes the file only where it is absent, and never overwrites a
  repo's edits. a key rhachet adds in a later release is written into the file only if absent
- **rework**: clean
- **confidence**: 80% — findsert is the guess; an upsert would erase a repo's tuned values
- **where**: yield point 1; F3 (retired: no hidden default)
- **verdict**: the file ruled; findsert best-guessed
- **superseded** (S152): `rhx init` never writes the repo's file, which is `.agent/budget.mech.yml` and opt-in; no
  default limits
