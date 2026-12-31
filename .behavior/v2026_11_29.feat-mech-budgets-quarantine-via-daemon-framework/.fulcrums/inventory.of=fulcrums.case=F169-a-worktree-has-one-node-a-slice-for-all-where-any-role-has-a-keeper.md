# F169 — a worktree has one node, and it is a slice for every role where any role has a keeper

- **fork**: F145 made slices for a role with a keeper, and plain nodes for a role with none. so one worktree had two nodes, each with the
  repo's whole sum: a sum of `'GiB 8'` let it use 16
  - (a) every worktree's node is a slice: one more call to systemd at the first run after each boot, in repos with no keeper too, and no
    sum at all where there is no user manager
  - (b) one node per worktree: a slice for all of its roles where any of them has a keeper, else plain
- **taken**: (b)
- **how**: the compile looks at every role of the repo, and writes the one node, and each role's, into the flat file. the gate reads it there
- **the one seam**: a repo's first keeper turns the node from plain to a slice. runs alive at that instant end in the node they began in, so
  for that long the sum is kept in each apart. it happens once per keeper added, and lasts as long as those runs do
- **rework**: clean — one choice in the compile
- **confidence**: 90%. run nodes under a slice are probed (F145)
- **where**: blueprint, contract 7 and `.the tree of nodes`; `[i005]`
- **amends**: F145
- **verdict**: best-guessed 2026-12-30, from a peer review
