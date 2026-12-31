# F305 — a keeper's box is sized by its skill alone

- **amended by F330**: what a key caps is what `cost` prices it by: the box for `iron.*` and `proc.depth`
- **amended by F329**: `proc.depth` caps the box, so its breach is the box's as well, struck on the trigg that filled it
- **sharpened 2026-12-30**: each budget key says what it caps, `caps: 'run' | 'box'`, in `MECH_BUDGET_KEYS`. `time.*` and `proc.width` cap a run, so a run in a box takes them from its `run` line; `iron.*` and `proc.depth` cap the box
- **fork**: a keeper has one box for all its triggs. a repo caps `hook://brain.onBoot` at `'MiB 256'`, and a boot hook calls a keeper whose postgres is up at 880 MiB. which cap has the box?
  - (a) that of the run that starts: the box shrinks, the kernel ends postgres, and whoever filled the box is struck
  - (b) the lowest of all its triggs: a cap on one event sizes what every other caller shares
  - (c) the skill's own, with its role's and the repo's defaults and maximums, and no trigg in it
- **taken**: (c). the compile writes those values on the `box` line, so no start works them out
- **a keeper's `run` lines are as any skill's**: a run that goes into a box takes `time.*` and `proc.width` from there and all else from the `box` line. so a guard, which never goes into one (F287), is under each key of its trigg's cap
- **on a trigg**, for a run in the box, a cap or an entry's budget binds a keeper by `time.*` alone. an entry's other keys are a fault, `ignored`; a repo's cap is no fault, since it is there for every other skill, and `mech cost` says beside the keeper that it isn't bound by it
- **the rung**: constrain
- **amends**: F296
- **rework**: clean · **revoke**: two-way
- **confidence**: 92%
- **where**: blueprint, contracts 7 and 14; `[i003]`; usecase 13; the keeper brief, the layers brief
- **verdict**: best-guessed 2026-12-30, from a peer review
