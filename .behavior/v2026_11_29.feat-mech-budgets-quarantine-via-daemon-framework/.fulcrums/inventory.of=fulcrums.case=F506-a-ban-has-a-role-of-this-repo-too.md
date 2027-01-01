---
disputes: ergo-acceptance-journey-coverage/i002/blocker.9
rework: clean
revoke: two-way
confidence: 92%
verdict: null
---
# F506: a ban takes the hooks of a `.this` role too

- **the fork:** a reviewer reads `bans: []` in `getLinkedRolesWithHooks` as a ban that spares a `.this` role.
  (a) pass the bans there too; (b) leave it
- **taken:** (b). the triggs that loop gets are the allowed ones alone, so a banned trigg of a `.this` role is gone before it. the bans are needed only for a hook declared in `hooks.onBrain`, and the one that a `.this` role has there is the framework's own sweep, which no ban is for
- reachable: no. a `.this` role that declares a hook on a banned address has it left out: `init.mechs.faults` [case4] is that very case
- rational: no. it can't come up, by the line above
- relevant: no. the two kinds of role are treated alike
- baseless: no. checked the docblock of `asRoleWithTriggHooks` (`triggs` is each trigg of the role that the repo allows), and the snapshot of [case4][t1]: `.this/any · rhx guard.tide` is under `hooks forbidden by .agent/budget.mech.yml`
- reckless: no. if it were wrong, one more hook runs, and one word mends it
- orphaned: no. none, the acceptance case proves it already
- **confidence:** 92%. the case is run on ci, by the built cli
- **where:** `src/domain.operations/brains/getLinkedRolesWithHooks.ts`, `blackbox/cli/init.mechs.faults.acceptance.test.ts`
- **verdict:** null
