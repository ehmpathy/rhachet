# F201 — a run no budget reaches is only watched

- **amended by F304**: so too at a hook's own `timeout`: with no budget the gate ends its first process alone, and what that had started goes on
- **amended by F314**: whether a sum reaches a run is asked of the node it is in, by the flat file of that node's worktree, as the run begins
- **fork**: on the day of an upgrade no budget is set anywhere. a skill starts a daemon, waits, and a person presses ctrl-c. does the gate end the daemon?
  - (a) yes, as F183 has it for any run: the upgrade took a daemon away that went on before
  - (b) no: where no budget reaches a run, the gate passes the signal on, waits, and records
- **taken**: (b), for a caller that is gone too. `[i003]` promised it: what an unbudgeted run leaves "is not ended"
- **a signal the caller chose to ignore is ignored by the gate as well**, as under `nohup`. bun gives each child the default for every signal, so the gate reads that
  choice from its caller, `SigIgn` in `/proc/<ppid>/status`
- **the rung**: constrain
- **probed**, `rhx mech.signal.probe`: bun sees the choice and doesn't pass it on; a gate that reads it from its caller lets the run go to its end
- **amends**: F183, usecase 12
- **rework**: clean · **revoke**: two-way
- **confidence**: 92%, probed
- **where**: blueprint, contract 8, codepath a; `[i003]`
- **verdict**: upheld by the wisher, 2026-12-30 (S170)
