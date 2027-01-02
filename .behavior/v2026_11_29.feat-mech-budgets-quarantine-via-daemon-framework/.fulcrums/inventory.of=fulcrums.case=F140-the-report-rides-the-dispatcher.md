# F140 — the boot and stop report rides the dispatcher, with no hook of rhachet's own

- **amended by F255**: each stop has a report, a later one of a turn only of what is new since
- **amended by F241**: a clone enrolled with `-p` has no report, at its boot or its stop
- **amended by F233**: where a refusal and a word for the person are both due, one json carries both, at exit 0
- **amended by F181**: no one file lists the open notices; the dispatcher looks at the places each kind is read from

- **fork**: a quarantine must be told at boot and at stop, but `rule.forbid.framework-owned-hooks` lets rhachet write no hook
  of its own. (a) a second framework hook; (b) into `boot.md`; (c) the dispatcher, which already runs on both events, prints
  it
- **taken**: (c). on `SessionStart` and `Stop`, the dispatcher looks for one file of open notices for this worktree. where it
  is absent it does naught, at the cost of one file check; where it is there, it runs the report and merges its verdict as
  it merges any rule's
- **why not (b)**: `boot.md` must stay byte-stable for the prompt cache (`inventory.of=requirements.case=10`), and a
  quarantine changes by the minute
- **what follows**
  - the dispatcher line for these two events is written wherever a role has a `mech.yml` or the repo has
    `.agent/budget.mech.yml`: a human wrote one or linked one, as with the budget gate
  - what the brain must fix refuses the first stop of a turn (exit 2, by `stop_hook_active`); what no one here can fix is a
    `systemMessage`, which a person sees and which refuses naught
- **rework**: clean — one block of the dispatcher
- **confidence**: 75%
- **where**: `[i020]`, `[i021]`; usecase 14; `case=9`
- **verdict**: best-guessed 2026-12-29
