# F28 — the record init orchestrator is proven by its leaves and at acceptance

## .the fork

`setRepoActorRecordForInit` composes the record converge, the link of recorded package roles, the
unlink of undeclared ones, and the report. the grain rule asks an integration suite of an orchestrator.

- (a) prove each decision in its leaf, and the composed path at acceptance, with real installed packages
- (b) add a dedicated integration suite over the orchestrator as well

## .taken

(a). each branch is a named leaf with its own test: `getAllRoleSlugsToLink.test.ts` (link a recorded,
unlinked role), `getAllRoleSpecifiersToUnlink.test.ts` (unlink an undeclared one; a broken install
unlinks naught), `getAllRecordSlugsKnown.test.ts` (a broken install drops no recorded role),
`asRepoActorRecordReportLines`, and `setRepoActorRecordConverged.integration.test.ts`. the composed
path runs at acceptance against installed packages: `init.repo-actor-record` [case8] (a fresh clone
links each recorded role), `init.focus` (an exact list unlinks mechanic), `init.acceptance` (a package
that fails to load). an integration suite would need the same installed-package fixtures the
acceptance tier already builds, so it would repeat that tier with no new branch.

## .rework

clean — an added test file, no change to the code.

## .confidence

70%. the cost: a fault in the wire between leaves shows first at acceptance, a slower tier.

## .where

`src/domain.operations/init/record/setRepoActorRecordForInit.ts`.

## .verdict

open.
