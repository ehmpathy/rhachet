# F118 — a skill called by a skill runs below its caller's node

- **fork**: one skill calls another through `rhx`. who ends it, and who is struck?
- **taken**: the callee runs in a node of its own below the caller's, so a cancel of the caller ends both. a callee
  refused (quarantined, or over a cap) is no strike on its caller
- **what follows**
  - the callee's budget caps the callee; the caller's caps both, as `iron.*` is a sum of its tree
  - a strike for the callee's own breach lands on the callee, on the trigg `call`
  - a callee of another role counts its ram and cpu toward the caller's role (F134)
  - a count of live runs can't be read off the tree, so `proc.width` is kept by lock files (F133)
- **rework**: clean
- **confidence**: 75%
- **where**: F13, F74; review A10; case 11
- **verdict**: best-guessed 2026-12-29 (S153)
