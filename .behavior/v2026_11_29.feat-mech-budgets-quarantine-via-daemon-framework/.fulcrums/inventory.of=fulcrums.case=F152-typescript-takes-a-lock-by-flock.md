# F152 — where typescript needs a lock, it takes it through `flock(1)`

- **fork**: a cron's or a sock's entry runs one at a time, a strike is counted, and an old ledger file is dropped: each under a
  lock, and each in typescript, not in the gate. which lock?
  (a) `withRepoMutex`, the repo's own; (b) a lock dir, as claude's login lock; (c) a third mode of the gate; (d) `flock(1)`,
  from a child whose stdin is a pipe from us
- **taken**: (d), as `src/infra/lock/withFileLock.ts`
- **why**
  - (a) lapses after 5 minutes and is never renewed, so a sock's run past that would lose it, and a second run would start beside
    it. an owner that dies blocks its peers until then
  - (b) stays only while its owner renews it, and still needs a stale bound
  - (c) works, but a box with no gate still wakes crons, and would have no lock
  - (d) is freed by the kernel as its owner dies. it is the same lock the gate takes in c, so one file can be shared by both
- **probed**: `rhx mech.lock.probe`, under node and bun: 40 at once, one took it; its owner ended by `kill -9`, free 3 to 7 ms
  after; one take costs about 4 ms. `flock` is in `util-linux`, an essential package on ubuntu, so no box lacks it
- **what stays**: `withRepoMutex`, where it guards a file of the repo at init. those last milliseconds
- **rework**: clean — one file
- **confidence**: 92%
- **where**: blueprint, contract 10, file tree, codepaths c and d
- **verdict**: best-guessed 2026-12-30
