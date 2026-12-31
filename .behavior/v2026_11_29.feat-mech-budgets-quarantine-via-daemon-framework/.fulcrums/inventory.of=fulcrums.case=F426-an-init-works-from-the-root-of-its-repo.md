---
rework: clean
revoke: two-way
---

# F426: an init works from the root of its repo, whichever dir it is run in

- **the fork**: every init now links roles, boots, and units. run in a subdir, it looked for packages there, and would have found none
- **taken**: it reads the packages, and `--prep` the `package.json`, at the git root
- **weighed**: the dir it is run in, as before. then a package below the root could have roles of its own, and no one is known to do so
- **its limit**: a monorepo must have rhachet at its git root
- **confidence**: 88%, since no one has said that they init below a root
- **where**: `src/contract/cli/invokeInit.ts`
- **verdict**: null
