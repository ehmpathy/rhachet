# F134 — what a callee uses counts toward its caller's role

- **amended by F308**: a sum's width counts as its ram does: the callee is part of its caller's task, and its own role's sum has no part in it
- **amended by F312**: the same from inside a keeper's box: the callee sits beside the box, under the keeper's role
- **amended by F321**: `iron.disk.*` is the exception: a callee with a disk key of its own counts in its own role's sum, and one inside its caller's fence is all its caller's
- **amended by F314**: the same where the callee is of another worktree
- **fork**: a skill of role A calls a skill of role B through `rhx`. B's run sits below A's (F118), so the kernel sums its ram
  and cpu under A's node. whose `budget.sum` counts it?
  (a) A's, the role that called; (b) B's, the role that wrote it; (c) both
- **taken**: (a) for `iron.*`. one process sits in one place in the tree, so one role's sum counts it, and a cancel of the
  caller must end both
- **what follows**
  - B's skill still has its own budget, its own strikes, and its own `proc.width`: only the sum differs
  - the role's `proc.width` in `budget.sum` counts by the skill's own role, since lock files do not depend on the tree (F133)
  - a role called often by others can use more of the box than its own sum says; the caller's sum still caps it
- **rework**: clean — where a run's node is made
- **confidence**: 70%. (b) would need the callee outside its caller, which gives up the one cancel
- **where**: F118, F13; `[i005]`
- **verdict**: best-guessed 2026-12-29
