# F317 — an init takes away what a gone worktree left in memory

- **amended by i039**: the drop-ins of its sums' slices go too, once systemd has stopped each. they outlive a reboot, and the runtime dir doesn't, so a gone worktree is found by either
- **fork**: each worktree that runs a skill gets a dir in `$XDG_RUNTIME_DIR` and a few nodes in the kernel. both use ram, and stay till a reboot. a test suite makes many short-lived worktrees. who clears them?
  - (a) the last run of a worktree, as it ends: it would remove the nodes that the figure of a sum is read off (F310), and every run would pay for it
  - (b) an init, as it does for a gone worktree's units and boxes
- **taken**: (b), `delMechTreesOfGone`
  - `<tree8>` is a hash, so whoever makes that dir, a gate or our typescript, writes the worktree's path into `<tree8>/tree` before aught else, as `Tree=` has it in a unit
  - a worktree's locks are in `<tree8>/locks/`, so they go with it. only the box's own are in `rhachet/locks/`
  - gone, no run alive, no process in its nodes → the nodes go, from the innermost out, and then the dir, in three steps: renamed aside; the worktree and its runs' locks looked at once more; deleted. a worktree made again at that path meanwhile loses naught
  - a daemon that no budget reached is left alone, and so are the nodes around it (`[i003]`)
- **the rung**: reuse, of the way units and boxes are cleared
- **what it costs**: one short file per worktree, and one look at a dir per init
- **rework**: clean · **revoke**: two-way
- **confidence**: 95%
- **where**: blueprint, contracts 13, 20, codepath f; `[i014]`
- **verdict**: best-guessed 2026-12-30, from a peer review
