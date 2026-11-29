# F29 — the hook sync calls the mech operations directly

## .the fork
- **direct**: the hook gather point (`brains/getLinkedRolesWithHooks`, `getAllRepoThisRolesWithHooks`, `dispatch/setHookDispatchersForTarget`) and the init orchestrator (`init/hooks/syncHooksForLinkedRoles`) import the mech domain's exported operations (`asRoleWithMechLines`, `asMechLinesOfRole`, `getAllMechFilesOfRepo`, `setMechRecordBesideManifest`, `assertNoMechSilentDropForRepo`, `asMechLinesReportLines`)
- **port**: a new contract or port object between brains and mech that the sync calls instead

## .taken
direct. the price a `mech.yml` line sets must shape every hook a role contributes, on every path that wires hooks. that rule has one home: the gather point every sync path passes (`rule.forbid.scattered-invariant-guards`), so the gather point calls the operation that applies it. each import names an exported operation of the mech domain by its own file; none reads mech storage, a private field, or a dao around an operation (`rule.forbid.multiplicative-composition`). init is an orchestrator, and an orchestrator composes the operations of the domains it orders.

a port would put one more file between two calls and change no dependency direction: `brains` would still depend on the mech rule, now through an alias.

the write-time boot cap has the same shape: `genBootCapVerdictOfWrite` imports only the `BrainTokenCounter` type, and the counter itself arrives through `context`, wired at the contract layer (`invokeBootCapCheck`).

## .rework
clean. a port is one new file plus a repoint of six import lines.

## .confidence
75%. a reviewer who reads every cross-domain import as a leak will keep the point; the commander may want a port as a house rule.

## .where
`src/domain.operations/brains/**`, `src/domain.operations/init/hooks/syncHooksForLinkedRoles.ts`, `src/domain.operations/boot/genBootCapVerdictOfWrite.ts`.

## .verdict
open.
