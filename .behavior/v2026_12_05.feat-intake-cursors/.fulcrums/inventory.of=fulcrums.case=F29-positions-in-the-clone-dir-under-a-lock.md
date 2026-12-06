# F29 — positions live in the clone dir, written under one lock

- **fork.** where a position persists
  - (a) `clones/serial=<s>/cursors/<repo>.<role>.<sock>.json`, under a `with-simple-mutex` lock
  - (b) the mech ledger, as the last kept id
- **taken.** (a). a position derives from one run, so the clone dir is its home (`rule.require.clone-scoped-artifacts-in-the-clone-dir`); two writers (the clone process and `rhx clone cursor set`) share one lock (`inventory.of=requirements.case=6`). (b) reaches into the mech ledger's layout, which mech `g007` excludes
- **rework.** clean
- **confidence.** 85%
- **where.** `[i002]`, `[i008]`
- **verdict.** open
