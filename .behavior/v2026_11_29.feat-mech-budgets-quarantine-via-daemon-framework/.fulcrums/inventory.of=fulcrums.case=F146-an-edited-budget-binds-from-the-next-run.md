# F146 — an edited budget binds from the next run, with no init

- **fork**: budgets are read at `rhx init` into one flat file. a person edits `mech.yml`; when does it bind? (a) at the next
  init; (b) at the next run
- **taken**: (b). the flat file lists each source file with its size and mtime. the gate checks them, some twenty file
  checks; where one differs, it asks the bun entry to write the flat file again, once, then starts the run
- **why**: usecase 18 says a new `.agent/budget.mech.yml` binds "from the next run on", and an author who tunes a value
  should see it at once
- **what it does not do**: an edited trigg still needs an init, since an os unit has to be written
- **the cost**: ~40 ms, once per edit
- **rework**: clean
- **confidence**: 85%
- **where**: `[i004]` (its break path, "a budget edited after init, read unchecked"); usecase 18
- **verdict**: best-guessed 2026-12-29
