# F303 — a package whose hook is a plain command is not released

- **fork**: 21 of the 27 hooks installed in this repo are plain commands: `bash …/x.sh`, `node -e …`. their authors chose that form to spare an rhx start. yet the dispatcher runs a skill's own file in both forms. what has them move?
  - (a) init's readout names each, as designed so far. the one who reads it is a consumer, who can't move it
  - (b) the publisher's own build, `rhx repo introspect`, refuses it, exit 2, with the move to make
- **taken**: (b), as ruled, and our docs say that the two forms cost the same
- **measured**, `rhx hooks.dispatch.kinds.probe --runs 40`, 2026-12-30, one no-op hook at load 9.7: `bash <file>` 62.4 ms median, `rhx <skill>` 62.0 ms, a true rhx start 282.4 ms
- **best-guessed within it**

  | point | guess | why |
  |---|---|---|
  | what is refused | a hook whose command is no single `rhx` call of a skill: a `bash <file>`, a `node -e`, a wider shell line, a `run --init` | none of those has a skill's name, so its budget and its quarantine go by a path or a hash (F304), and its own package can't write either |
  | an `rhx` call still under `hooks.onBrain` | passes | a consumer on an older rhachet reads that place alone. were a package made to leave it, that consumer would lose its guards with no word |
  | the move it prints | the file from `inits/claude.hooks/` to `skills/`, the new command, and the `not` line of `boot.yml` that keeps it out of a boot; for a `node -e`, a small skill that has that line in it | one edit, one build |
  | a role of `repo=.this` | init's readout names it, as before | it has no build |
  | a published role | runs as today till its next release | `[i021]`: a fault blocks only the one who can fix it |

- **never at a consumer**: no init, enroll, or boot is any slower, louder, or stopped by it (`[i020]`)
- **the rung**: reuse, one more line of `[g008]`, which a minor may add
- **what it costs**: a consumer whose rhachet is older than the dispatcher pays a true rhx start for each hook that moved, some 220 ms
- **rhachet's own stop check**, `./node_modules/.bin/rhachet roles cost --all --when hook.onStop`, is in no role's build, so no build refuses it. it starts by the bun entry already: `bin/run` sends `roles cost` to `run.bun`. so naught changes there, and it has a `shell://` address as any plain command (F304)
- **amends**: F158
- **rework**: clean · **revoke**: two-way
- **confidence**: 90%
- **where**: vision, point 0; `[g008]`; blueprint, codepath g; usecases 8 and 16; the hook catalog
- **verdict**: that a build fails on it, ruled 2026-12-30; the table best-guessed
