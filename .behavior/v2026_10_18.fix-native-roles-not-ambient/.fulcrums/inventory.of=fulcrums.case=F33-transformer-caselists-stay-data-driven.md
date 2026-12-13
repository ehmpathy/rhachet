# F33 — transformer caselists stay data-driven, with bare `test()`

## .the fork

the 5.3 given-when-then review asks that nine transformer test files wrap each case of a
`TEST_CASES.map(... test(...))` loop in `given(...)` / `then(...)`.

- (a) convert each loop to `given` / `then`
- (b) keep the data-driven caselist with bare `test()`

## .taken

(b). two rules speak, and they agree on this grain: `rule.require.given-when-then` makes
given/when/then *recommended* for unit tests (required for integration), and `rule.prefer.data-driven`
names this exact shape, `TEST_CASES.map(thisCase => test(thisCase.description, ...))`, as the
preferred form for unit tests of transformers. every flagged file tests a pure transformer. the
idempotence law in `asRepoActorRecordNext.test.ts` rides the same caselist, so one table feeds both.

## .rework

clean — a per-file wrap, no behavior; a reviewer who prefers (a) can land it file by file.

## .confidence

80%. the two rules overlap at unit grain, and a reader may weigh the house convention above the
transformer-specific preference.

## .where

`asRepoActorRecordSeed.test.ts` · `isRepoActorRecordUncurated.test.ts` · `asRoleSlugsOfManifests.test.ts` ·
`getAllRoleSlugsToLink.test.ts` · `getAllRoleSpecifiersToUnlink.test.ts` · `asAmbientRoleRefs.test.ts` ·
`getAllRecordSlugsKnown.test.ts` · `asPrepareRhachetBareReportLines.test.ts` · `asRepoActorRecordNext.test.ts`

## .verdict

open.
