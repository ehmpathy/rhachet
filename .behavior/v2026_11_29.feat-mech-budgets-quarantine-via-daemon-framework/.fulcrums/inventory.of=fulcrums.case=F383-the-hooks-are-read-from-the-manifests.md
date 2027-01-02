---
rework: clean
revoke: two-way
---

# F383: the hook sync reads the manifests, never the flat file

- **the fork:** the blueprint has `getLinkedRolesWithHooks` read what the repo forbids from the flat file's `forbid` lines, compiled first where a source differs. it could read the manifests by itself.
- **taken:**
  - the compile is two: `getAllMechsOfRepo` reads each manifest, and `setMechBudgetsFile` writes the flat file from that. the hook sync asks the first alone. so a hook's timeout is the very wall its budget has.
  - the place a hook was declared in, `form`, is on `RoleHookOnBrain` too, set as the two places are read into one. no role writes it.
  - a brain that keeps no word of the place is asked for no change by it, or each init would write that hook anew.
  - `rhachet run`'s own flags are still compared with the ones a call is read by, in the parity test that was to go. a new flag there would else change what a hook runs, and no test would say so.
- **weighed:** by the flat file, a sync would write one, and read back what it had in memory.
- **confidence:** 95%
- **where:** `mech/budget/{getAllMechsOfRepo,setMechBudgetsFile}.ts`, `brains/{asRoleWithTriggHooks,getLinkedRolesWithHooks,syncOneRoleHooksIntoOneBrainRepl}.ts`, `brains/dispatch/constants.route-parity.integration.test.ts`
- **verdict:** null
