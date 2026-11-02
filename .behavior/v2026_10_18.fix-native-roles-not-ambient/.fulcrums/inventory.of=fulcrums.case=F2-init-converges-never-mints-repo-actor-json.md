# F2: init mints the repo actor record when absent

- **the fork** — when no repo actor `actor.json` exists, (a) skip; (b) mint one at init
- **taken** — first (a): init knew no brain. superseded by S2 → (b): a tracked definition must exist to be
  read and reviewed. the brain is `claude`, the enroll default (`invokeEnroll.ts` `DEFAULT_BRAIN`)
- **rework** — clean. one branch in the converge
- **confidence** — 90%
- **where** — `src/domain.operations/init/boots/setRepoActorBrainDir.ts`
- **verdict** — owed
