# F18 — `pute.ram` is the peak resident memory of the run's tree

- **fork**: how to measure ram. (a) the sum of resident pages over every live pid of the tree, from
  `/proc/<pid>/statm` field 2, one builtin read per pid per sample; (b) the proportional figure from
  `/proc/<pid>/smaps_rollup`, which counts a shared page once across the tree; (c) a cgroup's
  `memory.current`
- **taken**: (a). it is one cheap read per pid, the same read path as cpu. it counts shared pages
  once per pid, so the figure errs high, toward safety. (b) is exact but its read is heavier; the
  research stone measures both and may swap. (c) needs a delegated cgroup (the reason the vision
  samples at all)
- **unit**: MiB, the peak over the run. in `mech.all`, the sum of each live run's current figure
- **rework**: clean — the read source is one function inside the watcher
- **confidence**: 70% — macos has no `statm`; its `ps -o rss` fallback is the same idea, unmeasured
- **where**: yield point 1, `.how it works`; `case=2` [t1]; `case=11` [t5]
- **verdict**: open
