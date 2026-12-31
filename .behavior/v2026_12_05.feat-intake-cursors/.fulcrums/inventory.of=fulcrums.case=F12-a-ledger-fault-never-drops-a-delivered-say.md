# F12 — a say-ledger fault is traced, and the say still lands

- **fork.** the socket's `onSaid` seam records each delivered text on the ledger; the write can fault
  - (a) rethrow: the fault reaches the socket, and the say fails or the socket crashes
  - (b) trace the fault and ack `delivered`: the say lands, and the ledger lacks one text
- **taken.** (b). the say is already in the brain-cli's input when `onSaid` runs, so a throw cannot undo it; it can only drop the ack or crash the server that serves every peer. a missed ledger text costs one said turn read as human, which a later capture shows in the intake
- **rework.** clean: rethrow in the catch, and flip the `case2` test in `genCloneSocketServer.onSaid.integration.test.ts`
- **confidence.** 75%, since a reviewer asked for a loud fault and the cost is one misread turn
- **where.** `src/domain.operations/clone/socket/genCloneSocketServer.ts`; `genCloneSocketServer.onSaid.integration.test.ts` case 2
- **verdict.** open
