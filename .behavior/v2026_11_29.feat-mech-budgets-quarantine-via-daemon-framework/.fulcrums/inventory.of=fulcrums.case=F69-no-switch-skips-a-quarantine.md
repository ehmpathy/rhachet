# F69 — no switch skips a quarantine; a test seam lives only under the test harness

- **fork**: the vision named `RHACHET_QUARANTINE=0` as "the one off switch, read only by tests and
  named in every refusal's context", and two test seams (`RHACHET_QUARANTINE_DIR`,
  `RHACHET_MECH_LEDGER_DIR`) that redirect the quarantine dir and the run ledger. a seat that sets
  one on a single `rhx` call runs a quarantined mech. (a) keep the switch, named in each refusal;
  (b) keep the switch, never named; (c) no switch on a production path: only `quarantine del` lifts a
  quarantine, and each test seam takes effect only under the test harness
- **taken**: (c). a switch named in every refusal is a lift any seat may read and use; one left
  unnamed is still a lift a seat may find. the seams stay, because hermetic tests need them, but a
  production path ignores them
- **rework**: clean — `[i009]` boundary cases; the yield's edgecase and hermetic-tests lines
- **confidence**: 80% — how the harness is told apart from a production run (an env var the test
  harness alone sets, or a build flag) is the blueprint's; a seat that forges that marker is
  deliberate evasion (`a006`)
- **where**: `[i009]`; `1.vision.yield.md` (the edgecases, the hermetic-tests line)
- **verdict**: best-guessed 2026-12-10, from the second blind review (C1)
