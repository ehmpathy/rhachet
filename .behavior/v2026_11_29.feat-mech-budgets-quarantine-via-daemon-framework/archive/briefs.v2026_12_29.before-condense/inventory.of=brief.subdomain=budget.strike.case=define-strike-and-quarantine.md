# brief: define.strike-and-quarantine

- **path**: `briefs/behavior/domain=roles.mech/define.strike-and-quarantine.md`
- **teaches**:
  - one cancel writes one strike, with the key and the value. a strike belongs to a skill and a trigg
  - the third strike in the window sets the quarantine, on one skill and one trigg, for each clone there. the window is one
    hour, or three ticks of the cron where that is longer; no key sets it. it reaches the one worktree it happened in
  - a quarantined mech never starts, and its caller is told the two paths out; the refusal leads with
    `rhx roles mech cost`, and each `del` it prints names the `--trigg`, and the `--clone` or `--scope grove` where one is set
  - `quarantine del` lifts it, from any actor, on any kind of mech; `get` and `del` always pass a quarantined guard;
    the next runs are watched as ever
  - a run no budget reaches is never struck, so it has no quarantine but one set by hand
  - a bad sock event has its own quarantine, apart from the mech's
  - the third strike of a keeper shuts its box and ends all in it
- **draws from**: invariants i008, i009, i005; assumptions a007, a008; guarantee g003.
  one brief covers both subdomains because a strike exists only to count toward a quarantine
- **status**: owed.now
