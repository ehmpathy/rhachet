---
rework: clean
revoke: two-way
disputes: arch-hazards-maintenance/i002/nitpick.2
confidence: 88%
verdict: null
---
# F013 — the scene git run defaults its exits to `[0]`

- **the fork**: a required `exits: number[]` at each of the 30 call sites; or an optional `exits`, with the scene's norm (a git command that succeeds) as its default
- **taken**: `setSceneGitRun` in `src/.test/assets/` takes `exits?: number[]`, and a call that names none expects exit 0
- **why**: `rule.forbid.undefined-inputs` binds internal contracts of the product, where a forgotten input travels the call stack unseen. this is a test scene asset: its default is the one exit a scene expects of nearly every git command, a wrong default fails loud (`MalfunctionError` with the args, the status, and a hint), and a required list would put `exits: [0]` at 26 of 30 calls with no fact added
- **reachable**: yes. a caller can omit `exits`
- **rational**: no. the omission means "this command must succeed", and a command that does not fails the scene at once
- **relevant**: no. the rule guards a product input against silent travel; the asset raises on any exit it did not expect
- baseless: no. read `setSceneGitRun.ts` and its 30 calls: the 4 that name `exits` all name the merge or rebase that stops on a conflict
- reckless: no. if wrong, a later edit makes the input required, with no product change
- orphaned: no. none, no repair is left for another repo
- **rework**: clean. one sedreplace over the call sites
- **revoke**: two-way
- **confidence**: 88%. `rule.forbid.undefined-inputs` names internal contracts without a carve-out for test assets
- **where**: `src/.test/assets/setSceneGitRun.ts`
- **verdict**: null
