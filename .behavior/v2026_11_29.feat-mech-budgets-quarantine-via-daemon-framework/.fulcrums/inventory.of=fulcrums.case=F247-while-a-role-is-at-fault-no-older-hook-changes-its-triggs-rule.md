# F247 — while a role is at fault, no older hook changes its `triggs` rule

- **fork**: a published role may declare one guard in both places, `triggs` and `hooks.onBrain`, to serve an older rhachet too. a typo in this repo's mod of it takes the `triggs` entry out of view, while the package still declares the older one. F230 keeps a
  sync from a delete then, and F245 calls a changed form an update. so an init would write the older form over the guard, and its next crash would let a call through. with an `actors.yml`, the union is made anew each time, and that guard would drop out
  - (a) leave each rule of such a role as it is, whole: then its sound entries can't be edited till the typo is fixed
  - (b) say which declaration may change which rule
- **taken**: (b), in one operation that both layouts call, `getOneRoleHookChanges`: what is declared, what is installed, and whether the role was read whole → what to add, change, remove, and leave
  - a role read whole: as declared, a move back to the older form too
  - a role that is `unread`, or that has an entry `skipped`: none is removed, and a rule of the form `triggs` is changed by a `triggs` entry alone. all else is as declared
  - a wanted role whose package won't load: naught changes
  - with an `actors.yml` what is installed is that actor's own manifest, or the repo actor's where it has none yet
- **the rung**: constrain
- **amends**: F230, F235, F245
- **rework**: clean · **revoke**: two-way
- **confidence**: 94%
- **where**: blueprint, contract 5, the file tree under `brains/` and `enroll/`; `[i016]`
- **verdict**: best-guessed 2026-12-30, from a peer review
