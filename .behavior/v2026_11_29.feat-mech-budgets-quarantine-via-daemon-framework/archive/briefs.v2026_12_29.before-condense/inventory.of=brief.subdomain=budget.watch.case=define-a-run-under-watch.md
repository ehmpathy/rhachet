# brief: define.a-run-under-watch

- **path**: `briefs/behavior/domain=roles.mech/define.a-run-under-watch.md`
- **teaches**:
  - each run gets its own cgroup v2 node, nested repo → role → mech → run
  - the kernel keeps the caps; two timers keep `time.wall` and `time.cpu`
  - at a breach the whole node is ended at once, never after the exit
  - box load never changes a verdict; a guard that is cancelled denies, and any other hook is skipped,
    with a line on stderr
  - the watcher's own cost is measured
  - a box with no delegated cgroup runs unwatched: the record says `unwatched`, one stderr line names the cause and the
    fix, and the stop names it once per turn; a run is never refused for it. so too for one key the box cannot keep: the
    other caps bind, and the record names that key
- **draws from**: invariants i007, i016; F21; assumptions a001, a002, a005; guarantee g002
- **status**: owed.now
