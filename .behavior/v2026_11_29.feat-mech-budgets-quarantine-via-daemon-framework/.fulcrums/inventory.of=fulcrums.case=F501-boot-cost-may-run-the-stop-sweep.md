---
disputes: ergo-contract-snapshots/i002/nitpick.12
rework: clean
revoke: two-way
confidence: 70%
verdict: null
---
# F501: `boot cost --all --when` runs the stop sweep

- **the fork:** `rhx roles boot cost` takes `--when hook.onStop` beside `--all`, and then runs the same sweep as `rhx roles cost` does for the stop hook. a reviewer calls that a surprise on a verb for the boot alone.
  (a) give `boot cost` no `--when`; (b) the two verbs have the same flags
- **taken:** (b). the sweep is of boots: their budgets, their faults, their mods. it has no mech half, so it is the boot's own work on either verb
- reachable: yes. by whoever types both flags
- rational: no. `--when` names a hook as the caller, and its help says so. no person is one
- relevant: no. what it prints is of boots alone, which is what the verb says. it changes no boot: the one file it may write is the note that this clone was told of its drift
- baseless: no. checked `invokeRolesCost.ts` (one function adds the flags, one emits the text)
- reckless: no. to drop a flag is one line
- orphaned: no. none, the hook of the role calls `roles cost`, and that stays
- **confidence:** 70%. a verb with fewer flags would be plainer
- **where:** `src/contract/cli/invokeRolesCost.ts`
- **verdict:** null
