# F22 — a dormant cursor wakes on the next growth, spawn, or operator set; never on a poll

- **fork.** how a cursor learns its consumer came back
  - (a) a periodic recheck of each dormant cursor
  - (b) the next transcript growth, clone spawn, or `rhx clone cursor set`
- **taken.** (b). a clone copy of a sock lives exactly while the clone is live (mech `[i031]`), so for a clone copy "down" means quarantined, and a release of the quarantine is an operator act; a poll would cost a timer per dormant cursor for a case the next growth covers. the wisher first named a periodic recheck, then moved to one cursor per consumer (S9); the recheck is not carried
- **rework.** clean: a recheck timer is one line in the wake rule
- **confidence.** 75%: a backlog waits through an idle span after a consumer returns
- **where.** `[i005]`, `case=3`
- **verdict.** open
