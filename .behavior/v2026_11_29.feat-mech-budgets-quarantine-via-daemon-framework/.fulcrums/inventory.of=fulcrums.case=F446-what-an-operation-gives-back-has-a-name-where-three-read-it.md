---
disputes: arch-opport-decomposition/i002/nitpick.1, arch-opport-decomposition/i002/nitpick.3
rework: clean
revoke: two-way
confidence: 90%
verdict: null
---
# F446: what an operation gives back has a name where three read it

- **the fork:** `MechInvocationRan` and `MechInvocationOfFile` are each the return of one operation. declare them inline on it, or keep the name?
- **taken:** keep both names
- reachable: no. the concerns say that no other operation has the shape. both do, as below
- rational: no. an inline shape here would be written out again, or derived by `ReturnType`, in each that reads it
- relevant: no. `rule.forbid.io-as-interfaces` excepts a shape with three users or more, and both have that
- baseless: no. each user was looked up in `src/`:
  - `MechInvocationRan`: `execMechInvocation`, `asMechSockWent`, `execMechCronWake`
  - `MechInvocationOfFile`: `asMechInvocationOfFile`, `getAllMechInvocationsAlive`, `setMechInvocationsWalled`, `asMechBreachOfInvocation`, `genMechNoticeLook`
- orphaned: no. none, since no work is left behind
- **weighed:** the two of this round with one user, `MechGatePieces` and `ProcOutOfCgroup`, are inline now
- **confidence:** 90%. `MechInvocationRan` has just the three
- **where:** `src/domain.operations/mech/invocation/`
- **verdict:** null
