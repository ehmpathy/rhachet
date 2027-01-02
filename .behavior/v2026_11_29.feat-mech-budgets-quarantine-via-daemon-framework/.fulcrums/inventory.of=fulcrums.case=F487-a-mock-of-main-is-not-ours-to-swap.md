---
disputes: mech-test-scope-purity/i001/blocker.7, mech-test-scope-purity/i001/nitpick.2
rework: clean
revoke: two-way
confidence: 70%
verdict: null
---
# F487: a mock of main is not ours to swap

- **the fork:** two suites keep `jest.mock` calls that main has: `execUpgrade.test.ts` (a unit suite, 11 mocks) and `syncHooksForLinkedRoles.integration.test.ts` (5 mocks, with a docblock).
  (a) swap each for an injected fake, so the suite has no mock; (b) keep what main has, and add no mock of the same kind
- **taken:** (b). main's `execUpgrade.test.ts` has ten of the eleven `jest.mock` calls. this change adds one, `syncAndReportLinkedRolesAnew`, since `execUpgrade` now calls it, and the real one links from the disk of the repo. main's `syncHooksForLinkedRoles.integration.test.ts` has the same five mocks and the same `.mock` / `.why` / `.real` docblock. this change adds [case8], [case9], [case10] that reuse them, and no mock
- **why not (a):** to swap ten mocks for fakes is a redesign of a main suite and of the signature of `execUpgrade`. that is past this change
- reachable: yes. the mocks are in the files
- rational: yes for blocker.7, as one more mock of the same kind as its ten peers is the smallest change. yes for nitpick.2, as a leaf cannot be made to raise a rejected non-Error or a `TypeError` on demand
- relevant: no. `rule.forbid.unit.remote-boundaries` asks for injected fakes in a unit suite, and the suite is main's as a whole, with ten of eleven. for the integration suite, `rule.forbid.integration.mocks` allows a documented unavoidable mock, and the docblock is there
- baseless: no. checked the eleven `jest.mock` calls of the current suite and the ten of main (`git show origin/main`), the five of the integration suite on both sides, the docblock at the top of it, and the cases 8 to 10 (lines 491, 604, 697)
- reckless: no. a later swap is a change of one suite at a time
- orphaned: no. none, the real calls run in `blackbox/cli/upgrade.acceptance.test.ts`, `init.hooks.acceptance.test.ts`, and `init.mechs.faults.acceptance.test.ts`
- **not conceded:** the console spy of `invokeRepoIntrospect.integration.test.ts` (nitpick.1 of the manifest part) is repaired with a docblock. that is a different file and a different concern
- **confidence:** 70%. a line of main that a change touches may be fixed forward, and the reviewer may say we touched both suites
- **where:** `src/domain.operations/upgrade/execUpgrade.test.ts`, `src/domain.operations/init/hooks/syncHooksForLinkedRoles.integration.test.ts`
- **verdict:** null
