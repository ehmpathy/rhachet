---
rework: clean
revoke: two-way
disputes: enroll-impl-arch-defects/i005/nitpick.2
confidence: 80%
verdict: null
---
# F019 — two small transformers and two stage reads stay as they are

- **the fork**: merge `asCountOfLinesAbsent` and `asTextWithLinesConverged` into one op that returns the text and the count, and read the unmerged list once for both stages; or keep each call as it is
- **taken**: keep. each transformer is pure, has its own unit test, and names one act. the count reads the text before the converge, and the converge reads the same text, so the two differ only by a bug that a unit test of either would show. the stage read is one `git ls-files` per stage, twice per repair, and a repair is a rare act of one human
- **why**: a merged op of two results is a name for two acts, with a larger test, to save one pass over three lines of text. a shared list read would add a parse step and an injected list, for a cost of a few milliseconds in an act a repo meets once
- **reachable**: yes. the two diffs are written twice
- **rational**: no. the cost is three lines of text and one git call, in a rare path
- **relevant**: no. no promise of the wish names either
- baseless: no. checked `genRepoHooksGitattributes.ts` and `genRepoActorSettingsRepaired.ts`: each call site is one line, and each transformer has a test
- reckless: no. if wrong, one commit merges them, with no contract change
- orphaned: no. none, no repair is left for another repo
- **rework**: clean. none
- **revoke**: two-way
- **confidence**: 80%
- **where**: `src/domain.operations/init/hooks/genRepoHooksGitattributes.ts`, `genRepoActorSettingsRepaired.ts`
- **verdict**: null
