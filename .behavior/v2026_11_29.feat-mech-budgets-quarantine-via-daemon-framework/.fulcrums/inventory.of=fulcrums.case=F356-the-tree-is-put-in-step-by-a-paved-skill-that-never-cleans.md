---
rework: clean
revoke: two-way
---

# F356 — the tree is put in step by a paved skill, which never cleans first

- **fork**: a build cut short left no `dist/`, and so every hook of this repo failed. the install and the build were each refused as unpaved. (a) ask for each command by hand, each time; (b) pave one skill, `rhx deps.sync`, which installs from the lockfile and builds where stale
- **taken**: (b), with `build:ifstale` as its build: it compiles over what is there, so a build cut short never leaves less than it found
- **why**: the same step comes back at each move onto main, and in phases 3, 5, and 9 of the roadmap
- **what it costs**: one skill of this repo; `build:ifstale` skips a build when no file is newer than the stamp, so a dist edited by hand is not caught
- **promoted**: `rhachet-roles-ehmpathy#1970`, for the hint that names `npm ci` in a pnpm repo
- **confidence**: 95%
- **where**: `.agent/repo=.this/role=any/skills/deps.sync.sh`
- **verdict**: null
