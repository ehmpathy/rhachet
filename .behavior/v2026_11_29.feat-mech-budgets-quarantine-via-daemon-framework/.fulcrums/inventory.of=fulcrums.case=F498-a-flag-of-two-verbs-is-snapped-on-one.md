---
disputes: ergo-contract-snapshots/i002/blocker.11
rework: clean
revoke: two-way
confidence: 80%
verdict: null
---
# F498: a flag that two verbs share is snapped on one of them

- **the fork:** `rhx roles boot cost` has the same flags as `rhx roles cost`, by one function. a reviewer wants a snapshot of each flag on the second verb too.
  (a) snap `--all`, `--what`, `--subject`, `--top`, `--if-present` again on `boot cost`; (b) snap each once, on `roles cost`, and on `boot cost` only what differs
- **taken:** (b). both verbs call `addBootCostCommand` for the flags and `emitBootCost` for the text. what differs is that `boot cost` has no mech half after it, and [case19] snaps that
- reachable: no. a drift of one flag's text on `boot cost` alone has no code to come from
- rational: no. a change in the shared text turns the `roles cost` snapshots red first
- relevant: no. each text a caller meets has its snapshot. a second copy of the same text proves no more
- baseless: no. checked `invokeRolesCost.ts` (the shared pair), and `roles.cost.acceptance.test.ts`: `--what`, `--top`, `--subject`, `--all` and `--if-present` are snapped there, and [case19] has the boot alone, no `--role`, `--when` alone, an empty role, and the help
- reckless: no. a case more is a few lines at any time
- orphaned: no. none, no text is without a snapshot
- **confidence:** 80%. low, since someone may split the shared function some day, and then each verb owes its own
- **where:** `src/contract/cli/invokeRolesCost.ts`, `blackbox/cli/roles.cost.acceptance.test.ts`
- **verdict:** null
