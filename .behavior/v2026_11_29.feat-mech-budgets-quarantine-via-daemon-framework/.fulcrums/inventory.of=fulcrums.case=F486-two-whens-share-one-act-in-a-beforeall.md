---
disputes: mech-given-when-then/i001/nitpick.7
rework: clean
revoke: two-way
confidence: 60%
verdict: null
---
# F486: two `when` blocks share one act in a `useBeforeAll`

- **the fork:** in `[case7]` of `hooks.dispatch.gates.integration.test.ts`, the act (fire both dispatchers, stop the gate) is in a `useBeforeAll` at the `given` level. `rule.require.given-when-then` wants an act in a `when`.
  (a) move the act into a `when`, or a `useWhen`; (b) keep it in the `useBeforeAll`
- **taken:** (b). both dispatchers must fire at the same time, since each takes the whole span of an event. two `when` blocks (`amid`, `early`) read the result of that one act
- **why not (a):** an act in one `when` would leave the other `when` with no act of its own. a second run of an act of about 70 s, one per `when`, is not an option
- reachable: yes. the act is in a `given`-level hook (line 560)
- rational: no. a shared act of that span, split by `when`, would run twice, or hide in the first
- relevant: yes. the rule says the act belongs in a `when`. so this fulcrum is a fork that the rule may rule on
- baseless: no. checked `[case7]` (lines 522 to 605): the `said` of the `useBeforeAll` has both results, and the `when` loop at line 577 reads `said[moment]`. the `howto.write-bdd` brief teaches `useBeforeAll` for a shared resource
- reckless: no. a move later is local
- orphaned: no. none, each `when` names its moment, and asserts on its slice of the shared result
- **the soft spot:** the howto names a shared scene, data. ours is a shared act. `rule.require.useThen-useWhen-for-shared-results` names `useWhen` for a result shared across `when` blocks, and a move to it is possible
- **confidence:** 60%. the rule is direct, and our ground is the cost of a second run
- **where:** `src/domain.operations/brains/dispatch/hooks.dispatch.gates.integration.test.ts` [case7]
- **verdict:** null
