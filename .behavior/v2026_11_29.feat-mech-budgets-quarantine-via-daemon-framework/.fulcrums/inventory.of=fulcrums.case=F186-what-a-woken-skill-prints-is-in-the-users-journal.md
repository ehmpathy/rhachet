# F186 — what a woken skill prints is in the user's own journal

- **amended by F194**: it is there under the run's name, `--identifier rhachet-<run>`, and never by unit
- **amended by F221**: `rhx roles mech ledger --run <run>` prints it, since a clone may not run the journal's own command

- **fork**: a cron's or a sock's skill prints, and no terminal is there. (a) a file of ours per run; (b) the user's systemd journal, where a unit's
  output goes by itself
- **taken**: (b)
- **the rung**: reuse. the journal is there, has a cap of its own, and drops its oldest; a file of ours would need both (`[i014]`)
- **where a person finds it**: `rhx get cron://…`, `rhx get sock://…`, and a failed event's notice print the command, `journalctl --user --unit
  '<unit>'`, beside the last run's exit. so a cron that exits 1 each hour can be seen, and its words read
- **probed**, `rhx mech.unit.run.probe`: stdout, stderr, and the exit are there
- **rework**: clean · **revoke**: two-way
- **confidence**: 90%
- **where**: blueprint, contracts 13 and 16; the cron and sock catalogs
- **verdict**: best-guessed 2026-12-30, from a peer review
