# F11 — a stop outside a clone is told, as the vision reads

- **fork.** a Stop in a session that is no clone (no `RHACHET_CLONE_SERIAL`) has no intake to feed
  - (a) stay silent, and start no node process
  - (b) print one stderr block with the cause and the fix, as vision case 5 reads
- **taken.** (b). the vision asks for the notice, and a reviewer graded the departure a blocker. the notice costs one echo in the dispatcher, no node process, and exits 1 so it never blocks
- **rework.** clean: delete the echo, flip the dispatcher acceptance case
- **confidence.** 90%
- **where.** `bin/hooks.dispatch.sh` intake step; `blackbox/cli/hooks.dispatch.intake.acceptance.test.ts` case 3
- **verdict.** taken as (b); the earlier best guess (a) was overturned by the vision text
