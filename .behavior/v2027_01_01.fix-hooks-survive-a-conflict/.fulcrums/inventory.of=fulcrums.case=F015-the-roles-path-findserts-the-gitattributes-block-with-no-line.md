---
rework: clean
revoke: two-way
disputes: arch-hazards-behavior/i003/blocker.1
confidence: 80%
verdict: null
---
# F015 — the `--roles` path findserts the `.gitattributes` block with no line

- **the fork**: print the findsert line from every init that can write it; or only from `init --hooks`, and leave the `--roles` path quiet
- **taken**: as F011. `init --hooks` says the line; the `--roles` path findserts the block as a quiet precondition of the brain dir
- **why**: the block is a precondition of the two hook files that the brain dir writes, and a repo meets it once. the line is said by the command a human runs to cure a conflict, where its reader looks. a line on every role link would repeat for a file the human did not ask about, and would move each init snapshot for no new fact. the `.what` of `setRepoActorBrainDir` is a fair point and is repaired: it names the findsert
- **reachable**: yes. `init --roles` writes the file with no line
- **rational**: no. the write lands once per repo; every later run is silent on both paths, and the block is a tracked line the human sees in `git status` and in the diff before any commit
- **relevant**: no. no promise of `--roles` names `.gitattributes`; the wish's promise is that the hook files survive a merge, which the block serves
- baseless: no. checked `invokeInit.ts` and `setRepoActorBrainDir.ts`: one report call, at the hooks step
- reckless: no. if wrong, a later change adds a report line to one more path; no contract moves
- orphaned: no. none, no repair is left for another repo
- **rework**: clean. one report call and its snapshots
- **revoke**: two-way
- **confidence**: 80%. a reviewer may weigh a tracked file written with no word above the reader's place
- **where**: `src/contract/cli/invokeInit.ts`, `src/domain.operations/init/boots/setRepoActorBrainDir.ts`
- **verdict**: null
