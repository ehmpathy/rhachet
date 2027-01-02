# F212 — no clone is enrolled from inside a disk fence

- **fork**: a skill with `iron.disk.size` may write in its own dir alone, and so may all it starts, for good. it calls `rhx enroll`. a clone writes its transcript, its socket, and its config
  elsewhere, so it can't live in there
  - (a) let it try: it dies on its first write, with some error of claude's
  - (b) the outer gate starts the clone from outside the fence, as it starts a gate (F161): a way out of a fence, for whoever names a clone
  - (c) say so at once: exit 2, with the fix
- **taken**: (c), as for a keeper called from there (F87). "this skill may write in its own dir alone (`iron.disk.size`), and a clone needs more. enroll it before, or from a skill with no disk key"
- **against `[i020]`?** no: no fault of a role, a hook, or the box blocks this one. no brain could boot in there, as with no login
- **how likely**: no skill of ours has a disk key and enrolls a clone
- **the rung**: disown
- **amends**: F191
- **rework**: clean · **revoke**: two-way
- **confidence**: 85%
- **where**: blueprint, contracts 11 and 15; `[i010]`
- **verdict**: best-guessed 2026-12-30, from a peer review
