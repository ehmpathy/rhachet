# F153 — a direct call's words are not recorded, and env names start with `RHACHET_`

- **amended by F246**: a fourth name, `RHACHET_MECH_HOOK`, for an `rhx` inside a hook with no gate

two small forks, both seen by a role's author or by whoever reads the ledger.

## a direct call

- **fork**: the ledger's `invoke` for a call typed by hand or by a clone: (a) the words as typed; (b) null
- **taken**: (b). an entry's call is written, since its role published it
- **why**: what is typed may have a token in it, and the ledger is a plain file that `ledger --output json` prints
- **cost**: `cost` can't part `git.repo.test --what types` from `--what acceptance` when both are typed. a skill whose modes cost so
  differently is priced at its worst, or becomes two skills
- **so too for a process left alive**: the record has its program and first word, and stderr the whole line, once
- **note**: a demo of the approved vision (`case=1`) had the words in it; the text of the same vision says "the entry's call". the
  demo now follows the text

## the env names

- **fork**: `RHX_SOCK_FOR`, as the vision had it, or `RHACHET_SOCK_FOR`; and the same for the mech's dir
- **taken**: `RHACHET_SOCK_FOR`, `RHACHET_MECH_DIR`
- **why**: each variable rhachet reads or gives today starts with `RHACHET_`, and none starts with `RHX_`

- **rework**: clean, both, until a role is released that reads them
- **confidence**: 85%, 90%
- **where**: blueprint, contracts 8, 9, 11; vision, "the ledger" and "a sock"
- **verdict**: best-guessed 2026-12-30
