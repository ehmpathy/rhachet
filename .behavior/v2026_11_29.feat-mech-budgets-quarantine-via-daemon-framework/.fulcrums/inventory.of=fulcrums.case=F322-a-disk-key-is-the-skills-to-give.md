---
rework: clean
revoke: two-way
---
# F322 — a disk key is the skill's to give

- **fork**: a disk key fences a skill to its own dir (F80). where no layer sets a key, a maximum is its value (F295). so does one line, `budget.iron.disk.size: 'GiB 5'`, in a repo's file fence each skill of that repo?
  - (a) yes, as any other key
  - (b) no: a skill's or an entry's own budget gives the value, a mod of it included. any other layer lowers it, and gives none
  - (c) a maximum counts the dir and fences no one
- **taken**: (b), for both disk keys
  - `MECH_BUDGET_KEYS` says it once, `givenBy: 'any-layer' | 'skill-alone'`. the chooser, the parser, and `cost` read it there
  - a disk key under `per.default` is a fault, `ignored`
  - a disk maximum, or a trigg's disk cap, that no skill under it has the key for is a fault too, as a disk sum with no skill in it is. the fix is a key on the skill that fills the disk, and never a default
- **why not (a)**: `git.commit.set` could no longer write `.git`, nor any skill call a keeper, and no skill could opt out
- **why not (c)**: a counter with no fence breaks what outlives its run (F321)
- **what it costs**: one disk maximum doesn't bound a repo whose skills have no disk key. the stop says so, by that fault, with the fix
- **the rung**: constrain. to eliminate is to drop the disk maximum, and then a key above what a repo allows could not be lowered. no key we have says who may give a value, so there was none to reuse
- **amends**: F295, F296, F321
- **confidence**: 94%
- **where**: blueprint, contracts 1, 6, 7, 15; vision, point 1; `[i003]`, `g001`; the layers brief; `1.vision.domain.subdomain=budget.key.md`
- **verdict**: null
