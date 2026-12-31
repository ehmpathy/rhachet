# F5 — `clone say` writes a hash ledger the capture drops by

- **fork.** a `say` reaches the pty as typed text, so the transcript holds no mark that tells it from a human turn
  - nheuron matched a crew stamp (`↘ from: `), and no such stamp exists in rhachet (grep of `src/**/*.ts` on main: 0 matches)
  - (a) `say` prefixes a visible stamp, which the brain then reads as part of the message
  - (b) `say` appends the hash of each delivered text to a ledger in the clone dir, and the capture drops a turn whose hash matches
- **taken.** (b). it leaves the message the brain reads unchanged
- **rework.** clean: a private ledger, read by one capture
- **confidence.** 60%. a human who types text identical to a just-said message would be dropped. the ledger needs a short window
- **where.** case 4
- **verdict.** —
