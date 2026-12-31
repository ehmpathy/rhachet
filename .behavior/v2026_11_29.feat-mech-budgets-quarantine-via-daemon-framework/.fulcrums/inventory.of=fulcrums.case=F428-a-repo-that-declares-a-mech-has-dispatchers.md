---
rework: clean
revoke: two-way
---

# F428: a repo that declares a mech has dispatchers, hooks or none

- **the fork**: the notices are told by the dispatcher of a boot and of a stop. a repo whose roles have no hook had none, so a quarantined cron there was never told
- **taken**: where the repo has a `budget.mech.yml`, or any role a `mech.yml`, an init writes a manifest with no rule in it, and wires each event
- **weighed**: wire the boot and the stop alone. it saves the cost of a dispatcher on each tool call, and is one more form of the file to keep right
- **weighed**: leave it. then who has only crons hears of no fault, which the vision rules out
- **its limit**: each event there costs one dispatcher that finds no rule, a few ms
- **confidence**: 85%, since that cost falls on repos that asked for no hook
- **where**: `isMechDeclaredInRepo.ts`, `syncHookDispatchersIntoTarget.ts`, `setActorHookDispatchManifestOfLinkedRoles.ts`
- **verdict**: null
