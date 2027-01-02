---
conceded: mech-given-when-then/i001/blocker.2, in part
rework: clean
revoke: two-way
confidence: 60%
verdict: null
---
# F490: a `let` that joins `when` blocks keeps the snapshot names

- **the fork:** `rule.require.useThen-useWhen-for-shared-results` bars a `let` that shares a result between `when` blocks. `walk()` in `roles.mech.walks.acceptance.test.ts` keeps one, `let last`, which each step reads.
  (a) carry the result by `useWhen` / `useThen`; (b) keep the `let` in `walk()`
- **taken:** in part. the two `let peer: Promise<CliSaid> | null` of [case4] and [case5] are gone: a step starts the peer with `void at.rhx(['crew.poll'])`, and the later step waits with `getUntilSoWithin(() => at.getAllProcesses().length === 0)`. `let last` stays (line 100, with a note)
- **why not (a) for `last`:** a `when` returns no value, and `useWhen` makes no `when` block (its source says it does not create a nested `when`, in `test-fns` 1.17.0). a step passed on by `useThen` loses `when: [tN] ...` in the name of each test, and so moves each snapshot key of the suite. there are 63 of them
- reachable: yes. each step reads the result of the one before it
- rational: yes. a shared result is what the rule is about
- relevant: no. the rule is for a result that a `then` could return. here the result crosses `when` blocks, which the helper cannot carry without a rename of every key
- baseless: no. checked `walk()` (line 94 on, the `let` at 100), the two `void at.rhx` steps (lines 406, 453), `getUntilSoWithin` (lines 419, 464), `useWhen.js` of `test-fns`, and the count of `exports[` in `roles.mech.walks.acceptance.test.ts.snap` (63)
- reckless: no. a move later is a rename of the keys and a resnap, and is local to one suite
- orphaned: no. none, the `peer` edit is proven by a run of the walks suite, which the blackbox lane owes
- **one claim of the drafts left out:** they said about 100 snapshot keys. the count is 63
- **confidence:** 60%. the repair is real, and our ground for the rest is a cost in names
- **where:** `blackbox/cli/roles.mech.walks.acceptance.test.ts`
- **verdict:** null
