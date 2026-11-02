# F7: the legacy record is re-seeded once, keyed on the `.actors/.gitignore` it was written under

- **the case** — an extant record from before this release holds the wide set (every `.this` role). kept
  as-is, it would track the lenses as a choice no human made, so it is re-seeded once to packages ∪ `any`
- **the first draft** — key "legacy" on "git does not track the file yet". 🔴 that stays true until the
  human commits, so every init before that commit re-seeds — and wipes a role the human added between the
  two inits. it also shells out to git inside init
- **taken** — key it on the `.actors/.gitignore`, read before this init writes it: if that file does not
  yet re-include the record, the record was written by an older release. rhachet owns that file whole
  (`findsertDirGitignore` converges it to fixed content), so the signal flips exactly once, in the same init
  that starts to track the record. the first draft rejected this for "a hand-edited gitignore"; a hand edit
  there never survives an init anyway
- **revised at execution** — 🔴 the gitignore key does not hold. `execRoleLink` writes the `.actors/.gitignore`
  on every link, so a `rhx roles link` flips the signal with no re-seed, and a legacy record then stays
  legacy forever. the key moves into the record: the converge writes `rolesCurated: true`, and only it does.
  a record without the mark is legacy. old readers ignore the field
- **checked** — a teammate on an old checkout holds the record untracked and ignored; git treats an ignored
  file as expendable, so their `git pull` overwrites it with the tracked one rather than refuse
- **rework** — clean. one predicate, read before the gitignore write
- **confidence** — 80%
- **verdict** — owed
