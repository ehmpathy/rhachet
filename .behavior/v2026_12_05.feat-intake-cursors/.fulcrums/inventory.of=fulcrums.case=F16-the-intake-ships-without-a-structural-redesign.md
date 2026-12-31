# F16 — the intake ships on its day-file log and per-clone lock, without a seq cursor, a spool, or a livelock cap

- **fork.** a reviewer asks for a structural redesign of the intake's inner shape
  - (a) a `(file, byte)` or `seq` cursor in place of the record id; a lock split so a consumer run never keeps the capture lock; a spool dir for records; a cap on records per handoff, or a banner that counts stops in a row; a pruned log; a thin cli over the orchestration in `invokeCloneIntake`
  - (b) ship the shape the vision approved, fix the two defects that lose data or skip work (arrival-day day files, a per-consumer fault boundary), and answer each redesign as a rework that waits for its harm
- **taken.** (b)
  - fixed: a late-read turn lands in the file of its arrival, so it sorts after every file a cursor has passed; a fault in one consumer is that consumer's outcome, and later consumers still run
  - declined, each with its own reason in the `.taken`: the cursor is a record id since the id is a hash that survives a reseed and a retry, and a `seq` would need a second counter kept in step with the log; the capture lock spans the consumer runs since the consumers read the log the capture writes, and a second stop of the clone waits two seconds then skips with one line; a cap on a handoff would change what the vision promised a consumer (all records past its cursor, once); the log grows by a day file a day, and a prune is a separate wish with its own retention call; the say ledger is only appended to, and a used text is named in an append-only `say.ledger.used`, so no rewrite can lose a say (this cure was pulled in at the peer's ask, since it was small and local); a cursor that names no kept record reads from the start, which a prune wish settles; the consumer kind stays a `Stop` matcher prefix `intake:`
- **rework.** clean: each decline is a later change that touches one op and its tests, and no consumer's contract moves with it
- **confidence.** 70%, since a reviewer may read an unpruned log and a lock kept across runs as a hazard that grows with use
- **where.** the `.taken.by_self` files of round i004, `setCloneExchangeIntakeStop`, `setCloneExchangeIntakeRecords`
- **verdict.** open
