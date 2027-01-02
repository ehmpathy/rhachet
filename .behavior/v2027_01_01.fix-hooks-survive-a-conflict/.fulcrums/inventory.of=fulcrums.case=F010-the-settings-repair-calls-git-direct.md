---
rework: clean
revoke: two-way
disputes: arch-hazards-behavior/i001/nitpick.2
confidence: 88%
verdict: null
---
# F010 — the settings repair calls git direct, with no injected seam

- **the fork**: pass git through `context` so the repair is unit-tested with a fake; or call `execFileSync('git', …)` in the operation, as its peer init operations do
- **taken**: the operation calls git direct (`genRepoActorSettingsRepaired.ts:86`, `:92`), and its integration test builds a real repo with `genTempDir({ git: true })` and a real merge
- **why**: a fake git cannot prove what the repair exists for: that git names stage 2 for a path that a `-merge` merge left unmerged. a fake would return what the test wrote, and the test would then prove the fake. `genRepoHooksGitattributes` and the rest of `init/hooks` call git or the filesystem direct in the same way, so an injected seam for one operation is the outlier
- **reachable**: yes. a caller could want to swap the git tool
- **rational**: no. no caller swaps git; the repair runs in the one init command, against the repo at `context.gitroot`
- **relevant**: no. the operation's promise is the repair of a real file against a real repo, and a fake breaks none of that promise but proves none of it
- baseless: no. checked `genRepoHooksGitattributes.ts` and the tests of `init/hooks`: none injects git, and the repair test runs a real merge
- reckless: no. if wrong, a seam is added later with no caller change
- orphaned: no. none, the integration test covers the operation against real git and no repair is left for another repo
- **rework**: clean. one added input
- **revoke**: two-way
- **confidence**: 88%. `rule.require.dependency-injection` reads broadly, and a reviewer may weigh a seam above a real test
- **where**: `src/domain.operations/init/hooks/genRepoActorSettingsRepaired.ts`
- **verdict**: null
