# F133 — `proc.width` is kept by lock files, not by the kernel's cap on nodes

- **amended by F302**: the places are per skill and trigg
- **amended by F308**: a run that a run called takes none in a sum
- **fork**: what refuses the start past a skill's `proc.width`, with no race?
  (a) `cgroup.max.descendants` on the skill's node; (b) one lock file per place, taken by the run's invoker
- **taken**: (b). a skill with `proc.width: 'TASK 4'` has four lock files, and a start that finds none free is refused
- **why not (a)**, though the kernel does admit exactly N (`rhx mech.keeper.count.probe`: 60 starts at once, 4 admitted)
  - it counts by place in the tree. a callee's node sits below its caller's (F118), so it would fill a place of its
    caller's skill, and take none of its own
  - an invoker that dies leaves an empty node, which fills a place until someone removes it, and an empty node looks the
    same as one a peer made a moment ago
- **why (b)**: the same probe, 60 starts at once, 4 admitted; an invoker ended by `kill -9` frees its place at once, with no
  sweep; and it counts by skill, wherever in the tree the run sits
- **what follows**
  - only the invoker carries the lock. the run it starts must not inherit it, or a leftover would keep the place
  - the lock files sit in the user's runtime dir, so a reboot clears them
  - a `budget.sum` width is the same, one set of lock files for the role
- **rework**: clean — it is one step of the gate
- **confidence**: 85%
- **where**: `[i005]`; the vision's `proc.width` line; F118
- **verdict**: best-guessed 2026-12-29, probed
