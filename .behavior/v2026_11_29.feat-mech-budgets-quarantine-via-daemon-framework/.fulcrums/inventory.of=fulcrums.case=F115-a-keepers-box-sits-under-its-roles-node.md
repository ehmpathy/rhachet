# F115 — a keeper's box sits under its role's node, so `budget.sum` counts it

- **fork**: does a kept process count toward its role's `budget.sum`? (a) no, it is apart; (b) yes
- **taken**: (b). the keeper's box (a systemd slice) is made under the role's node in the cgroup tree, so the role's sum
  reads what the kept process uses, as it reads a run's
- **what follows**
  - a role with a `budget.sum` has its keepers inside it; a keeper at the sum's edge refuses its next run, exit 2,
    unstruck, since the fault is not the caller's
  - one box per keeper, per worktree, so two params of one keeper share it (F112)
- **rework**: clean
- **confidence**: 85%; the node's path under a user slice is probed (F145)
- **where**: F112, F76; the keeper catalog; `[i005]`
- **supersedes**: F76's "keep's node", in the word only: the keeper has a box, and the box sits there
- **verdict**: best-guessed 2026-12-29 (S153)
