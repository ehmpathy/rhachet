---
disputes: mech-given-when-then/i003/blocker.3
rework: clean
revoke: two-way
confidence: 70%
verdict: null
---
# F541: the walk hands each step's result to the next by an array of proxies, not a `let`

- **the fork:** `walk()` in `roles.mech.walks.acceptance.test.ts` has one `when` per step, and each step reads what the step before it said. a reviewer wants the array gone, and each step a `useWhen('[tN] ...', () => useThen(...))`.
  (a) keep `const saids: CliSaid[]`, each a `useThen` proxy that is pushed once, in order; (b) change each step to `useWhen` and read the proxy of the step before
- **taken:** (a). the rule forbids a `let` that shares an async result, and there is none. an array that is pushed once per step, at collection, keeps each proxy where the next step can read it by its index. it is never written again, and it has no result until the step has run
- reachable: no. a step that failed leaves its proxy unset, and the next step reads it as a throw, not as the words of an older step. that was the defect of the `let`, and it is gone
- rational: no. `useWhen` makes no `describe` block, so a `[tN]` would not name each step, and each snapshot key (`given ... when: [tN] ... then ...`) would change, for all the walks, for a new form of the same share
- relevant: no. the rule names the `let`, and the text of the rule says the result is shared, not by what
- baseless: no. checked `useWhen.js` of test-fns 1.17.0: it runs its fn at once and returns it, with no `describe`. checked the rule `rule.require.useThen-useWhen-for-shared-results`: its enforcement names a `let`
- reckless: no. a change to `useWhen` is a rename of every key of each walk snapshot, and that can be done at any time
- orphaned: no. none, each step is a test of its own
- **confidence:** 70%. low, since the rule reads as if a closure is not the way, and a peer may stay with that
- **where:** `blackbox/cli/roles.mech.walks.acceptance.test.ts`
- **verdict:** null
