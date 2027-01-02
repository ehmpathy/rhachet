# F147 — the keyrack daemon steps out of the run that woke it

- **fork**: a run calls `rhx keyrack unlock`, which starts the keyrack daemon. the daemon is born in that run's node, so the
  gate would end it as an orphan. it must not (`[i010]`, S156). who takes it out? (a) the daemon itself, as its first act,
  before it listens; (b) the gate, which reads the daemon's pid file at the run's end and spares that pid
- **taken**: (a). the daemon writes its own pid into a node beside the runs, `user@<uid>.service/rhachet.keyrack/`. outside a
  run node, or where it can't, it does naught and goes on
- **why**: unlock returns only once the daemon listens, and it moves before it listens, so no run can end while its daemon is
  still inside. (b) needs the gate, in c, to know keyrack's file names
- **what it touches**: one call at the head of `startKeyrackDaemon`. the daemon is otherwise as it is today
- **what stays**: a run with a disk key is fenced to its own dir, and a fence passes to each child for good. a daemon first
  started there can't write its socket, so that unlock fails with the reason, and the fix is to unlock before the run
- **rework**: clean
- **confidence**: 85%. the move is the one the gate makes for a hook's subshell, probed (F135); the daemon's own move is not
  probed yet
- **where**: `[i010]`; the blueprint, `the tree of nodes`
- **verdict**: best-guessed 2026-12-29
