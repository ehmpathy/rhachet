# F125 — a budget adds at most ten ms to a run

- **amended by F339**: measured in c, a gate adds 2.6 ms of cpu, and none as it waits; what it costs is on record for each run
- **amended by F260**: ci asserts it by cpu, in pairs; the wall time is read on an idle box, in the playtest
- **fork**: what the watch itself may cost, which the vision left as a target. (a) at most 10 ms added to a run, at the
  median, on an idle box; (b) no target
- **taken**: (a)
- **why**: the probe added 5.0 ms over 50 runs and 6.5 ms over 200 (F21). the ledger record and the quarantine read come on
  top, so 10 ms leaves them about 3.5 ms. it matters most on hooks: one Bash call runs ten here, so up to 100 ms per call
  where they run one after another
- **on an idle box**: on a loaded one the figure measures the load, not the watch
- **rework**: clean — a target one test asserts
- **confidence**: 75%: the probe was a bash one, and the record write is not in it
- **where**: `2.1.criteria.blackbox.yield.md` (`.the watch's own cost`); F21
