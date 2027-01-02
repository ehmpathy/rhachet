---
rework: clean
revoke: two-way
disputes: behavior-intent-coverage/i002/blocker.4
confidence: 85%
verdict: null
---
# F012 — the manifest read-back throw is a backstop that no `rhx init --hooks` scene reaches

- **the fork**: build an acceptance case that drives `init --hooks` into the read-back throw; or cover the throw at its own grain and prove by acceptance that each bent `.claude` heals
- **taken**: the throw has its integration test (`getOneHookManifestAtDispatcherPath.integration.test.ts`, the cases of a link that leads elsewhere and of an absent link), and acceptance `[case22]`, `[case23]`, `[case24]` of `hooks.dispatch.acceptance.test.ts` bend `.claude` (gone, led to an actor dir with no manifest, a real dir with a file of the human) and prove each ends with the manifest at `.claude/hooks.dispatch.manifest`, where a live clone's `Read`, `Edit` and `Bash` pass
- **why**: the three scenes a human can make all heal before the read-back runs, since `setRepoBrainDirSymlink` findserts the link. `[case24]` was written to reach the throw and the init exited 0; so the throw guards a layout fault that the link step already closed, and no acceptance scene can reach it without a stub of the link step, which the acceptance tier forbids
- **reachable**: no. measured: three scenes, three heals, exit 0 each (`[case22]` to `[case24]`)
- **rational**: no. the fault needs a link step that failed and left no error
- **relevant**: yes. the promise of vision case 8 is the manifest at the path the refusal names, and acceptance proves it
- baseless: no. the three scenes ran against the built cli, and the read-back's own cases ran at the integration tier
- reckless: no. if wrong, a scene that reaches the throw gets an acceptance case later; the throw stays as it is
- orphaned: no. none, the throw is covered at its grain and no repair is left for another repo
- **rework**: clean. one acceptance case
- **revoke**: two-way
- **confidence**: 85%. a reviewer may weigh an acceptance snapshot of the error above the unreachable scene
- **where**: `src/domain.operations/init/hooks/getOneHookManifestAtDispatcherPath.ts`
- **verdict**: null
