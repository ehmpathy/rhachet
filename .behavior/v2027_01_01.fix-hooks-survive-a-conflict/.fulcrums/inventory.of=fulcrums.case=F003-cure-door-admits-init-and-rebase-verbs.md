---
rework: clean
revoke: two-way
---
# F003 — what the cure door admits

- **the fork**: admit `rhx init` with any argument (#873's patch), or `rhx init --hooks` alone; with or without the rebase verbs and the damaged source file; or a wider set (`git status`, any `Read`)
- **taken**: `[npx | pnpm [exec]] (rhx | rhachet) init --hooks`, exact, no other argument; the three `rhx git.branch.rebase` verbs while a tracked file has marks; and a `Read`, `Edit` or `Write` of `package.json` alone, while it has marks. never an edit of the manifest or the settings: the init rewrites those
- **why**: `--roles` links a subset, and a rewrite from a subset drops the guards of each role left out. a rebase that stopped needs its verbs to end, and `rhx init` cannot read the roles until `package.json` parses, so the clone must edit it by hand (`case=5`). any wider set is a wider way around a guard
- **rework**: clean. one exact match and one path compare
- **revoke**: two-way
- **confidence**: 85%. the `package.json` edit bypasses any guard on edits of it, for as long as it has marks
- **where**: `1.vision.yield.md`, cure 2 · `1.vision.experience.case=3` [t3] · `case=5`
- **verdict**: the wisher — a smaller door: `rhx init --hooks` and no other argument, since `--roles` can link a subset and drop a guard. the three rebase verbs and the `package.json` pair stand as drawn
