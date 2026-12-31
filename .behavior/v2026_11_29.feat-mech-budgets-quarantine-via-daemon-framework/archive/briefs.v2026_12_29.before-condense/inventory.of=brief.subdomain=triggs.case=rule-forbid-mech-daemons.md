# brief: rule.forbid.mech.daemons

- **path**: `briefs/behavior/domain=roles.mech.triggs/rule.forbid.mech.daemons.md`
- **teaches**:
  - the test: what does this process do between bursts of work? a time → a cron; a local event → a
    sock; warm for the runs that use it, or an upstream feed kept open into a sock → a keeper
  - the cues: a `while sleep` loop, a `nohup … &`, a local listener in a skill, a hand-built retry
    or dedupe, an os scheduler call
  - how each is enforced: orphan kill, scheduler refusal, review; and that rhachet itself keeps
    none just to wait for a trigg
- **draws from**: invariants i010, i011; F47; the philosophy beside it
- **status**: written
