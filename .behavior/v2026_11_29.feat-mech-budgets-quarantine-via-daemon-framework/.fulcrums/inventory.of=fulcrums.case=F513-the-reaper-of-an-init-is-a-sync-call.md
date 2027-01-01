---
disputes: ergo-contract-snapshots/i003/blocker.8
rework: clean
revoke: two-way
confidence: 95%
verdict: null
---
# F513: the reaper that an init calls is a sync call, so it is neither dropped nor raced

- **the fork:** a reviewer says `setMechInvocationsLostReaped` returns a promise that `syncRoleMechs` does not await. (a) await it; (b) see that it is no promise
- **taken:** (b). the function runs `spawnSync` and returns `{ kind }` at once. there is no promise to drop
- reachable: no. the call ends before the next step of `syncRoleMechs` starts, so no work is raced
- rational: no. a throw of a sync call inside the arrow is met by `run`, whose `await logic()` is in its `try`, so it lands in `synced.broke` as any other
- relevant: no. the contract `never a throw` is kept, by that `try`
- baseless: no. read `setMechInvocationsLostReaped.ts`: `const { status } = spawnSync(path, ['reap', context.tree.tree], …)`, and `syncRoleMechs.ts`: `run` with `try { await logic(); } catch`
- reckless: no. an `await` more is cheap, but it would tell a reader that the call is async
- orphaned: no. none, the code is as it is
- **confidence:** 95%. it turns wrong the day that function goes async, and its return type would then say so
- **where:** `src/domain.operations/mech/sync/syncRoleMechs.ts`, `src/domain.operations/mech/invocation/setMechInvocationsLostReaped.ts`
- **verdict:** null
