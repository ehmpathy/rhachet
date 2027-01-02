---
rework: clean
revoke: two-way
disputes: ergo-friction-hazards/i001/nitpick.2
confidence: 85%
verdict: null
---
# F011 — the `.gitattributes` line is said on `init --hooks`, and not on `init --roles`

- **the fork**: print `🪝 .gitattributes findserted` from every init that writes the file; or print it from `init --hooks` alone, where the hook files are written
- **taken**: `invokeInit.ts` prints it inside the `--hooks` step; `setRepoActorBrainDir` (the `--roles` path) findserts the same block with no line
- **why**: the report tells a human that the two hook files are now safe from a merge. `--hooks` is the command that writes those files and that a human runs after a conflict, so the line sits where its reader looks. the `--roles` path findserts the block as a quiet precondition of the brain dir; its report would repeat on every role link and tell the human of a file they did not ask about
- **reachable**: yes. a human on `--roles` sees no line
- **rational**: no. the block is findserted once; every later run is silent on both paths, and the next `init --hooks` says it when a line lands
- **relevant**: no. no promise of `--roles` names `.gitattributes`
- baseless: no. checked `invokeInit.ts` and `setRepoActorBrainDir.ts`: the report is printed once, where `genRepoHooksGitattributes` is called from the hooks step
- reckless: no. if wrong, the line is added to one more path with no change to a contract
- orphaned: no. none, no repair is left for another repo
- **rework**: clean. one report call
- **revoke**: two-way
- **confidence**: 85%. a reviewer may weigh the same write and the same report above the reader's place
- **where**: `src/contract/cli/invokeInit.ts`
- **verdict**: null
