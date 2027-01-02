---
disputes: ergo-snapshot-visual-blemishes/i002/blocker.17
rework: clean
revoke: two-way
confidence: 70%
verdict: null
---
# F527: two skills of main, changed by one word, stay as they are

- **the fork:** `mods.walk.sh` and `hooks.dispatch.probe.sh` are on main. this change swaps one word in each, `fix =` to `solve =`. `rule.forbid.probes-for-what-should-be-tests` lets an extant probe be till a change touches it.
  (a) move both into their tests, and take the skills out; (b) leave them
- **taken:** (b). what the rule guards against is not so here: each has an `.integration.test.ts` beside it, with snapshots and asserts, that ci runs and that is red once the behavior breaks
- **why not (a):** it moves two suites of main for a word. the swap itself was for one word everywhere, not for these two
- reachable: yes. the diff has one line of each
- rational: no. the harm of a probe is that no one runs it and it is green forever. ci runs these two
- relevant: no. they ask about mods and the dispatcher of main, not about mechs
- baseless: no. checked the diff against main (one line each), `mods.walk.integration.test.ts`, `hooks.dispatch.probe.integration.test.ts`, and their snapshots
- reckless: no. no behavior rests on the choice, and either can be moved later
- orphaned: no. none, their tests are there already
- **confidence:** 70%. by its letter the rule counts any touch
- **where:** `.agent/repo=.this/role=any/skills/mods.walk.sh`, `.agent/repo=.this/role=any/skills/hooks.dispatch.probe.sh`
- **verdict:** overtaken. the same concern came back, and by the letter of the rule it is right: `mods.walk` is a test now, `roles.mods.walk`, and `hooks.dispatch.probe` is gone
