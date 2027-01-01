---
disputes: ergo-snapshot-visual-blemishes/i002/blocker.4
rework: clean
revoke: two-way
confidence: 90%
verdict: null
---
# F526: the day suite is in the integration tier, by its name and by ci

- **the fork:** `blackbox/cli/roles.mech.day.integration.test.ts` sits beside suites named `.acceptance.test.ts`. a reviewer reads that as a mislabel, and expects no tier to run it.
  (a) rename it to `.acceptance.test.ts`; (b) keep the name
- **taken:** (b). the suffix names the tier, not the dir, and the integration shard of ci runs this file by name
- **why not (a):** the acceptance tier would take it from the shard it was given for its wall, and the name would say less than it does now
- reachable: yes. the file is there
- rational: no. ci does run it: `jest.integration.shards.jsonc:22` lists it
- relevant: no. main has peers of the same shape in that dir: `enroll.mods.integration.test.ts` and `enroll.from-skill.integration.test.ts`
- baseless: no. checked `jest.integration.shards.jsonc:21-22` and the files of `blackbox/cli`
- reckless: no. a rename later is one file, one snapshot, and one line of the shards
- orphaned: no. none, naught is left to do
- **confidence:** 90%. the shard list settles that it runs
- **where:** `blackbox/cli/roles.mech.day.integration.test.ts`, `jest.integration.shards.jsonc`
- **verdict:** null
