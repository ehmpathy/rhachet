---
rework: clean
revoke: two-way
---
# F002 — the stop sweep carrier may be a lens no delta actor names

## .the fork

the framework-owned stop sweep (`roles cost --all`) attaches to the first budgeted `.this` role in slug
order (`getAllRepoThisRolesWithHooks.ts:110`). a budgeted lens that sorts before `any` (say `.this/alpha`)
carries it. with no manifest the root hook pass writes the hooks of every linked role into the repo actor,
so the repo actor keeps the sweep. a delta actor derives its hooks from its own roles; it keeps the sweep
only where a clone or a mod arms it (`getLinkedRolesWithHooks.ts:191`).

- (a) leave the carrier rule as is; a delta actor with no clone is one no human is in
- (b) move the carrier to `any` where `any` is budgeted

## .taken

(a): narrow scope. a delta actor exists only once enrolled, and an enroll writes a clone dir, which arms
the sweep for every seat.

## .rework

clean: a carrier-order change in one transformer.

## .revoke

two-way.

## .confidence

90%: a seat runs a stop only while a clone runs in it, and `isCloned` is true for any clone dir in the
repo (`getOneStopSweepRelevance.ts:28`), so the sweep rides every seat (`getLinkedRolesWithHooks.ts:194`).
read, not run: execution adds a test with a budgeted `.this/alpha` and a `-driver` delta actor.

## .where

`src/domain.operations/brains/getAllRepoThisRolesWithHooks.ts`, `src/domain.operations/brains/getLinkedRolesWithHooks.ts:184-196`.

## .verdict

(a), ruled by the wisher on #966, 2027-01-01. the carrier rule stays; execution still adds its test.
