# F196 — each start looks at the cap of every sum above it

- **amended by**: F204, a child of the gate writes the cap; F205, one that takes no cap is waited on for 5 s
- **amended by F314**: a start looks at the sums its node is in, by the flat file of the worktree they are of, had a person called it or a run
- **fork**: a role's or a repo's cap changes while runs are alive below its node. who puts the new figure on the node?
  - (a) the compile, as it writes the flat file: it can't tell that a node was made an instant later, by a gate that read the old file
  - (b) each gate, as it starts: it reads what the kernel has, and writes where that differs from the flat file
- **taken**: (b). a plain node takes a write. a slice is systemd's, so `genMechSlice` writes its drop-in and has systemd read it. it is the one operation that makes
  a slice or caps it anew, a sum's and a keeper's alike
- **the cost**: a few reads under `/sys` per start. a write only where a figure differs
- **the rung**: constrain
- **probed**, `rhx mech.sum.recap.probe`: a changed drop-in binds a slice at once, with the run in it untouched, in 2.3 s on a busy box. a figure written by hand is put
  back at the next `daemon-reload`, which is why no gate ever writes one
- **rework**: clean · **revoke**: two-way
- **confidence**: 90%, probed
- **where**: blueprint, contracts 14 and 19, codepath a
- **verdict**: best-guessed 2026-12-30, from a peer review
