---
disputes: mech-test-scope-purity/i001/nitpick.2
confidence: 88%
verdict: null
rework: clean
revoke: two-way
---
# case0 is the clamp of the wire of the cure

the reviewer says `[case0]` of `upgrade.acceptance.test.ts` reads the env of the harness and never calls the contract.

- reachable: no. the cure of #978 lives in `jest.acceptance.globalSetup.ts`, which sets `npm_config_minimum_release_age` for every child the suite spawns; `[case0]` is the one test that reddens if that wire is cut, and a red of it in isolation names the cure as absent, which is the truth
- rational: no. every case of the file that runs `rhx upgrade` reaches a real install, where the age acts; only `[case0]` pins the value, and the scene test pins what pnpm does with that value
- relevant: no. no line of the acceptance rule forbids a case that pins a setup value of the suite; it asks that an action go through the contract, and the cases that act do
- baseless: no. the globalSetup and the case were read
- reckless: no. a wrong dispute costs one small case, which the reviewer may name again
- orphaned: no. none, the wire stays pinned
