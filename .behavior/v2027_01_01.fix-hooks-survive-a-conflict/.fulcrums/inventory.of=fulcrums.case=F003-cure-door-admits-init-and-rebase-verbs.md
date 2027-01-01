---
rework: clean
revoke: two-way
---
# F003 — what the cure door admits

- **the fork**: admit only `rhx init` (#873's patch), or also the rebase verbs and the damaged source file, or a wider set (`git status`, any `Read`)
- **taken**: a bare `rhx init`; the three `rhx git.branch.rebase` verbs while a tracked file has marks; and a `Read`, `Edit` or `Write` of `package.json` alone, while it has marks. never an edit of the manifest or the settings: the init rewrites those
- **why**: a rebase that stopped needs its verbs to end, and `rhx` cannot start until `package.json` parses, so the clone must edit it by hand (`case=5`). any wider set is a wider way around a guard
- **rework**: clean. one regex and one path compare
- **revoke**: two-way
- **confidence**: 75%. the `package.json` edit bypasses any guard on edits of it, for as long as it has marks
- **where**: `1.vision.yield.md`, cure 2 · `1.vision.experience.case=5`
- **verdict**: null
