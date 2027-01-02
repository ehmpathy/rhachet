# F83 — `proc` is width by depth, in tasks

- **fork**: `proc.{pids, live}` named neither what each counts nor its unit. (a) keep them; (b) a
  `task` group; (c) `proc.{width, depth}`, both in `TASK`
- **taken**: (c). `proc.width` counts root tasks side by side: one per run, or one per kept copy.
  `proc.depth` counts the tasks (processes and threads) under each root
- **why `proc` over `task`**: `proc` is the unix-native name of the subject, and `TASK` is the unit;
  a `task` group would say the unit twice
- **why one unit for both**: a root is a task too, and the key says which tasks it counts
- **depth is per root in every layer**, `mech.all` included; `width` alone sums there
- **cost**: no key caps a role's total tasks. a role 12 wide and 128 deep may reach 1536, where the
  old `mech.all` sum was 512. a role that needs less lowers its width or its depth
- **also follows**: `mech.all.depth` must be at least its deepest named mech; a breach of depth is
  always the run's own, so it always strikes; a keep's shared node gets width × depth
- **supersedes**: the key names in F4, F22, F57, F66, which keep the names of their day
- **rework**: clean — a rename across the vision, constraints, demos, and briefs
- **confidence**: 95% — the names, the unit, and per root are the wisher's; the lost total is a
  consequence the wisher was told of and did not object to
- **where**: `1.vision.domain.subdomain=budget.key.md`; `1.vision.yield.md`; `g001`, `g005`, `i004`,
  `i005`; `term=mech.budget.proc` and its `width`, `depth`, `task` peers
- **verdict**: ruled 2026-12-27 (S104). superseded in part by F93 and F96: `mech.all` is `budget.sum`, and
  `proc.depth` is refused under it, since a depth is per root and never sums
