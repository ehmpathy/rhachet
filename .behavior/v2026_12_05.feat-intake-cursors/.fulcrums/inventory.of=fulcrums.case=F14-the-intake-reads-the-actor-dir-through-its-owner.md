# F14 — the intake finds a clone's dir through the actor domain's own op

- **fork.** the intake scope needs a clone's on-disk dir, which lives under its actor
  - (a) import `getActorOndiskDir`, the actor domain's one owner of that path
  - (b) take the dirs as input, and make each caller derive them
- **taken.** (a). the actor dir has one owner, and over a dozen clone ops import it; a second path builder would be the drift the owner exists to prevent. (b) moves the same import into the cli and the pty, and adds a seam no other clone op has
- **rework.** clean: add an input, and move the import to the callers
- **confidence.** 80%
- **where.** `src/domain.operations/clone/exchange/intake/getOneCloneExchangeIntakeScope.ts`
- **verdict.** open
