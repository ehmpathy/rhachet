---
rework: clean
revoke: two-way
disputes: enroll-impl-arch-defects/i004/blocker.2
confidence: 90%
verdict: null
---
# F016 — the edits that came with the fresh tree stay out of every commit of this change

- **the fork**: revert the `package.json` bumps and the `.gitattributes` block of the fresh tree in this worktree; or leave them as they came and keep them out of each commit
- **taken**: leave them, and commit the route, the probe and the files this change writes, by path. the wisher ruled that a file that "came with the fresh tree, and is not your work" is put back as main has it by its owner, and that the commit has the route and the probe only
- **why**: a revert in this worktree would change files this work did not write, with no owner's word, and a later sync of the tree would restore them. the harm the reviewer names (a publish with a dependency moved to dev, a build prefix that fails before the init runs) needs a commit of those files, and no commit of this change names them. the own `.gitattributes` of this repo gains its block when the repo's init runs, as any repo's does, so the tool writes the block and no hand does
- **also in scope**: the other unstaged files of this tree. the deleted `.behavior/v2026_11_01.fix-clone-auth-lookup-timeout/.reviews/peer/` tree came with the fresh tree. the generated brain dir files (`hooks.dispatch.manifest`, the `settings.of.grove.json` type change) are artifacts of an init run. the deleted probe and its `boot.yml` line are this change's own and ride in its route commit by path
- **reachable**: yes. a commit by `git add .` would carry them
- **rational**: no. each commit is by path; the route's commit rule bars a commit no stone asked for
- **relevant**: no. no line of the wish names `package.json`; the wisher ruled on these files
- baseless: no. checked `git status`: the bumps are unstaged, none is in a commit of this change
- reckless: no. if wrong, the first commit review shows the file and one revert undoes it
- orphaned: no. none, the owner of the bumps is the fresh tree's sync, named in the wisher's message
- **rework**: clean. none
- **revoke**: two-way
- **confidence**: 90%
- **where**: the unstaged files of this tree, `package.json`, `.gitattributes`
- **verdict**: null
