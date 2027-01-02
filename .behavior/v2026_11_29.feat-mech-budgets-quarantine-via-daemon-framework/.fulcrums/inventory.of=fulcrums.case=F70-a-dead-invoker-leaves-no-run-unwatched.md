# F70 — a dead invoker leaves no run unwatched

- **fork**: the wall and cpu timers live in the invoker (`rhx`, the hook dispatcher). an invoker
  that is SIGKILLed or ended by the oom killer mid-run leaves its child alive with no timer; the
  kernel caps (ram, cores, pids) persist, the wall and cpu keys and the orphan check do not, and no
  daemon sweeps it. (a) accept it as a gap; (b) the run's node ends with its invoker (the invoker
  owns the node's lifetime, e.g. a unit bound to the invoker, or the node killed when its parent
  dies); (c) the wall cap is kept by the os, not the invoker (a per-run timer unit, or
  `RuntimeMaxSec` on a transient scope)
- **taken**: (b) or (c), the blueprint's choice: either way, no run outlives its watch. the cpu-total
  key still needs a live watcher; with (c) alone, a run whose watcher died is bounded by its wall cap,
  and that dependence is declared as an assumption with its blast radius (`a010`)
- **rework**: clean — `[i007]` boundary case and `a010`
- **confidence**: 65% — both forms exist in systemd (`BindsTo=`, `RuntimeMaxSec=`); which one costs
  least per run on the jit path is unmeasured
- **where**: `[i007]`; `a010`
- **verdict**: best-guessed 2026-12-10, from the second blind review (C2)
