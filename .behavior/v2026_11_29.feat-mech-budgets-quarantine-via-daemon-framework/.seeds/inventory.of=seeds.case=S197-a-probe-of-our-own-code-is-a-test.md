# S197: a probe of our own code is a test

## .said

> hey why isnt this just a test? .agent/repo=.this/role=any/skills/mech.paths.walk.sh ; forbid probes for what should be tests

> you can have them skipped on cicd if you think they take too long

> but still, tests are repeatable and evolvable. probes just masquerade. knawmean /

> i like your approach though a lot

> jst frame it better plz

> dont forget to enbrief the rule

## .settled

- a walk of our own paths is a test, and never a skill
- the approach stays: each command, every word it said, and its exit code
- a skip on ci is allowed where a test is too slow for it

## .landed

| where | what |
|---|---|
| `blackbox/cli/roles.mech.walks.acceptance.test.ts` | the walk, as a test, with each answer in a snapshot |
| `rule.forbid.probes-for-what-should-be-tests` | the rule |
| F476 | what became of the probes of this route |
