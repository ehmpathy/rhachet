---
rework: clean
revoke: two-way
---

# F418: in a modded repo, each link step puts the views in step, a changed link or none

- **the fork**: F256 says the views are put in step where a link changed. a package upgraded at one path changes no link, yet has new files
- **taken**: wherever the repo has a mod or a view, the sync runs. a view in step already is left as it is, so naught is written
- **weighed**: only where a link changed: the view would lack the new files until the next render
- **its limit**: a compare of each view per init, a few ms; and what the sync refused is told by the boot render after it, not here
- **confidence**: 90%
- **where**: `invoke/link/setRolesLinked.ts`
- **verdict**: null
