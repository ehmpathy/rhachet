# brief: define.leftover-kept-orphan

- **path**: `briefs/behavior/domain=roles.mech/define.leftover-kept-orphan.md`
- **teaches**:
  - a leftover is any process in a run's node at its exit
  - every leftover is an orphan, ended and struck, where a budget reaches the run. this is true of every run: skill,
    hook, cron, and sock
  - a kept process is never a leftover: it lives in its keeper's box, which rhachet made and capped before the run
    started, so each process the run leaves is inside it (F87)
  - found from process facts, never from a read of the mech's text
  - a process that moves itself out of its node is evasion, out of scope. one that lands outside a keeper's box is
    named by the keeper's next run, and at the stop, with a warn, and is never refused or struck
- **draws from**: invariants i010, i005, i006; assumption a006. the keeper's own rules sit in
  `../domain=roles.mech.skills.keepers/define.keeper.md`; this brief teaches the exit, where every kind meets them
- **status**: owed.now
