---
rework: clean
revoke: two-way
---

# F444: a test has a HOME of its own, and the product has no test seam

- **fork**: the vision and F69 name two env vars, `RHACHET_QUARANTINE_DIR` and `RHACHET_MECH_LEDGER_DIR`, honored only
  under the test harness. (a) build them, with a way to tell the harness apart; (b) build neither, and give each test a
  HOME of its own
- **taken**: (b). The ledger and the grove's quarantines both sit under HOME, so one HOME moves both, and all else that
  is kept per user with them
- **weighed**: (a) needs a mark that says "this is a test", which any shell could set. With (b) there's no such mark to
  forge, so F69's rule, that no switch skips a quarantine, is kept with less code
- **limit**: a shell that sets another HOME reads another ledger. That is so of each tool that keeps files per user, and
  it is a deliberate evasion (`a006`)
- **confidence**: 92%. The suites of the gate, the ledger, and the quarantines all run that way
- **where**: `1.vision.yield.md`, the lines on hermetic tests · amends F69's last part
- **verdict**: best-guessed 2026-12-31
