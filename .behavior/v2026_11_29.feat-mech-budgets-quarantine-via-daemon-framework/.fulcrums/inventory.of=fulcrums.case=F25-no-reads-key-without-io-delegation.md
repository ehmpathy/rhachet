# F25 — no reads key until `io` is delegated

- **fork**: the wish names reads among the budget keys. the box delegates `cpu memory pids` to
  `user@<uid>.service`, not `io` (measured 2026-11-30). (a) read `/proc/<pid>/io` for the run's
  live pids at each timer; (b) add `io` to the delegation with a one-time root drop-in, then use
  `io.stat` and `io.max`; (c) no reads key in this pr
- **taken**: (c), with (b) as the path. (a) brings back the per-pid read the cgroup design retired,
  and misses every process that exits between reads
- **rework**: clean — a key added later, a minor under `g001`
- **confidence**: 60% — it drops a key the wish names
- **where**: yield q24, pushback footnote
- **verdict**: ruled in part (S106): (b) is out, since rhachet never needs root (`[i001]`). reads joined
  `iron.disk.rate` (S103), so what remains is F82
