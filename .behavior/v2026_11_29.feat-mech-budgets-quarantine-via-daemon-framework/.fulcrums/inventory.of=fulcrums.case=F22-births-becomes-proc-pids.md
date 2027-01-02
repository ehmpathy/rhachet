# F22 — `proc.births` becomes `proc.pids`; `pute.cores` throttles

- **fork 1, births**: cgroup v2 has no fork counter; only eBPF counts forks, and it needs root.
  (a) keep `proc.births` per 10s via a `/proc` sample; (b) replace it with `proc.pids` = processes
  alive at once in the run, refused by the kernel past the cap. **taken**: (b). the nheuron storm
  starved the box through many processes alive at once, which `proc.pids` caps exactly; a fork rate
  only correlates with it
- **fork 2, cores**: `cpu.max` throttles a run to its rate rather than cancel it. (a) throttle;
  (b) read the rate and cancel past it. **taken**: (a). the box is protected and the run only
  slows; a run that slows past `time.wall` or `pute.cpu` is still cancelled and struck. so
  `pute.cores` is a cap, never a strike
- **rework**: clean — two key names and one verdict in the vision
- **what `proc.pids` loses**: a churn of short processes that never stack up (a serial loop of
  `grep` calls) is not caught by `proc.pids`; it is caught by `pute.cpu` and `time.wall`, since
  each fork and exec costs cpu. the ledger loses a birth count as a diagnosis; it keeps peak pids
- **confidence**: 85% — births ruled out by the wisher; the cores cap is the guess
- **where**: yield point 1; case=10 table; dimensions; `[i004]`
- **verdict**: fork 1 ruled by the wisher (2026-11-30): `proc.pids`; fork 2
  ruled 2026-12-28 (S108): a rate spreads, always (F88)
