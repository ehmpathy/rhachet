# F13 — the consumer run is a communicator, proved with real child processes

- **fork.** `setCloneExchangeIntakeConsumerRun` spawns `bash -c`, signals its process group, and sets timers
  - (a) inject spawn, kill, and timers through `context`, and prove the contract with fakes
  - (b) keep the spawn in the leaf, and prove TERM, KILL, a child that ignores TERM, and exit codes with real processes
- **taken.** (b). the leaf is the communicator: its whole job is the process boundary. a fake spawn would prove the fake, and the hazards (a group that outlives TERM, a recycled pgid, a pipe closed early) show only in a real process group; `setCloneExchangeIntakeStop.integration.test.ts` cases 3, 3b, 3c run them. the domain rule (exit 0 absorbs) moved out to the stop, so it needs no process
- **rework.** clean: add a `context` seam for the spawn
- **confidence.** 80%
- **where.** `src/domain.operations/clone/exchange/intake/setCloneExchangeIntakeConsumerRun.ts`; `setCloneExchangeIntakeStop.integration.test.ts`
- **verdict.** open
