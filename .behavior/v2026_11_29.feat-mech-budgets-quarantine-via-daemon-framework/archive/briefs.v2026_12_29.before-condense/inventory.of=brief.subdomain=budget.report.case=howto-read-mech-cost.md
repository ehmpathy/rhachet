# brief: howto.read-mech-cost

- **path**: `briefs/behavior/domain=roles.mech/howto.read-mech-cost.md`
- **teaches**: measure to move. which read answers which question:
  - `rhx roles cost` — what a role costs in all: its boot, and its mechs
  - `rhx roles boot cost` — its boot alone
  - `rhx roles mech cost` — its mechs alone: how each budget sits against its figures
  - `rhx roles mech statistics` — what spent the most, over a window (`--since PT24H`; `--by skill|trigg|clone|role`)
  - `rhx roles mech ledger` — what ran, one record per run
  - `rhx roles mech quarantine get` — what is quarantined, and why
- **draws from**: guarantee g004
- **status**: owed.after-execution — it shows real output
