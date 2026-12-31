# brief: define.daemon-framework

- **path**: `briefs/behavior/domain=roles.mech/define.daemon-framework.md`
- **teaches**:
  - one supervisor per git common dir; it owns every cron's clock and every sock's subscription
  - rhachet starts naught: a skill of the mech's own role calls
    `rhx daemon set --mech <kind>.<slug>`, and `del` stops it. the supervisor starts on the first
    `set` and exits once no mech is set
  - a cron never overlaps its own runs; a sock serves its queue one run at a time, oldest first
  - a cron and a sock of one slug are two mechs; runs across them may overlap
  - a sock run gets its event on stdin; a sock not set keeps no subscription: a `socket` send is
    refused (exit 2, the set command named), an `onlylive` `run` and a `buffered` `pull` are not run
  - rhachet binds no network port, and no process of a sock binds a port reachable off the box; each
    event is checked before its run (well-formed, new, small, within rate) and reaches the run on
    stdin only. authenticity is the adapter's job
  - rhachet owns the event line (`{ id, mark?, body, attrs? }`) and three `from:` contracts:
    `socket`, `onlylive: { run, catchup? }`, `buffered: { pull, ack }`. a service (github, slack)
    is a supplier's adapter, never rhachet code (F40)
  - a dead supervisor is not restarted; the boot names each mech left set without one
- **draws from**: invariants i016, i018, i019, i025, i026, i027; guarantee g006
- **status**: owed.now
