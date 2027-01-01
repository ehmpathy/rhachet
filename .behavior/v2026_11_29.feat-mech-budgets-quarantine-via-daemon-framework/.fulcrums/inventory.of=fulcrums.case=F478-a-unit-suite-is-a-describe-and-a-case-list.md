---
disputes: ergo-acceptance-journey-coverage/i001/nitpick.2, ergo-acceptance-journey-coverage/i001/nitpick.5, ergo-acceptance-journey-coverage/i001/nitpick.9, ergo-acceptance-journey-coverage/i001/nitpick.13, ergo-acceptance-journey-coverage/i001/nitpick.14, mech-given-when-then/i001/blocker.5, mech-given-when-then/i001/blocker.10, mech-given-when-then/i001/blocker.11, mech-given-when-then/i001/nitpick.1, mech-given-when-then/i001/nitpick.3, mech-given-when-then/i001/nitpick.4, mech-given-when-then/i001/nitpick.5, mech-given-when-then/i001/nitpick.6, mech-given-when-then/i001/nitpick.8, mech-given-when-then/i001/nitpick.9, mech-given-when-then/i001/nitpick.10, mech-given-when-then/i001/nitpick.11, mech-given-when-then/i001/nitpick.14
rework: clean
revoke: two-way
confidence: 65%
verdict: null
---
# F478: a unit suite is a `describe` and a case list

- **the fork:** `rule.require.given-when-then` asks for `given` / `when` / `then` in a suite. a unit suite of a pure function here is a `describe`, a `TEST_CASES` list, and one `test`.
  (a) turn each into `given` / `when` / `then`; (b) keep the list, as the shape a unit suite is meant to have
- **taken:** (b). the suites are pure and read no disk: `getPrepareCommand`, `asBootGuardReportLines`, `getOneRoleHookChanges`, `asHookDiscoveryFaultLines`, `asCallOfInvoke`, `getAllRolesVerbLoaders`, `getOneHookDispatchRuleOfBrainHook`, `asHookDispatchManifestText`, the eight of `mech/triggs`, the ten of `manifest`, and the rest the concerns name
- **the split:** a suite that reads disk is an integration suite, and is `given` / `when` / `then`. two of the 22 named in the invocation part (`asMechInvocationOutcomeOfWords`, `asPathSegmentOfUri`) read a shared tsv, so they were made integration and converted. that part is repaired in those two and refuted in the rest, in one concern
- reachable: yes. each suite is a list with no `given`
- rational: yes. a case list reads as a table, and a new case is one entry
- relevant: no. the rule asks for it in an integration suite, and for a unit suite its text is softer (see below)
- baseless: no. checked the rule text, `rule.prefer.data-driven` (its example is this shape, for unit tests), `getPrepareCommand.test.ts` (a `TEST_CASES` list, a `describe`, no `given`, no disk), and that each of the eight named files is a `*.test.ts` with no integration suffix
- reckless: no. a later move of one suite to `given` / `when` / `then` is local
- orphaned: no. none, each case is named, and is asserted
- **the soft spot:** the short form of the rule (`.md.min`, which the boot shows) says required for integration and recommended for unit. the full text says required for integration and expected for unit. so "recommended only" is true of the short form, and the full text is a little stronger
- **confidence:** 65%. one text says recommended, the other says expected
- **where:** the unit suites named above, in `src/domain.operations/**` and `src/contract/cli`
- **verdict:** null
