# F145 — nodes are plain cgroups; a systemd slice stands only above a keeper

- **fork**: docker takes a cgroup parent only by the name of a systemd slice, so a keeper's box is one (F112). it must sit
  under its role's node (F115), and a slice can sit only under a slice. (a) make every node a slice; (b) make slices only
  where a keeper needs them; (c) let the box sit apart, uncounted
- **taken**: (b). a role with a keeper has a slice for its worktree, its role, and each keeper; run nodes sit under them as
  plain cgroups. a role with none has plain cgroups all the way
- **why**: a plain node costs a `mkdir`; a slice costs a call to systemd, some 10 ms, so it can't be made per run. the flat
  file already names each skill's parent node, so the gate never sees the difference
- **probed**, `rhx mech.gate.probe`: a run node of ours beside a keeper's slice, under one parent slice, keeps its caps
  through the slice's start and stop, a scope inside it, a `daemon-reload`, and a new cap on the parent. so F115 stands
- **what follows**: a slice's name is short hashes, with the words in its `Description`
- **rework**: clean — where a node is made
- **confidence**: 80%, on one systemd version
- **where**: F112, F115; the blueprint, `.the tree of nodes`
- **verdict**: best-guessed 2026-12-29, probed. amended by F169: the choice is one per worktree, never per role
