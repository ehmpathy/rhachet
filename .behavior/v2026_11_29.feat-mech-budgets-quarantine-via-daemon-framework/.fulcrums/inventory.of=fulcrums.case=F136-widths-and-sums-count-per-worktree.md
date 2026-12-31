# F136 — widths and sums count per worktree

- **amended by F314**: a worktree's sums have what its own runs call in another worktree too, and their figures come from the file of the worktree whose sums they are
- **fork**: thirty worktrees of one repo carry the same role. do `proc.width` and `budget.sum` count (a) each worktree
  apart, or (b) the whole box?
- **taken**: (a). the tree of nodes gains one level: `rhachet/<worktree>/<repo>/<role>/<skill>/<run>`, and the lock files of
  `proc.width` sit under the same worktree
- **why**
  - each worktree has its own branch, so its own values. one shared node could carry only one of them
  - strikes, quarantine, a mech's dir, and a keeper's box are per worktree already (F120, F112)
- **the cost**: thirty worktrees may use thirty times a role's sum. no key caps the box as a whole today
- **rework**: clean — one level of a path
- **confidence**: 75%. the incident was a storm across a whole box, so a box-wide cap may be asked for next; it would be a
  value on the node above the worktrees
- **where**: `[i005]`; F19, F120, F133; the vision's `the tree` line
- **verdict**: best-guessed 2026-12-29
