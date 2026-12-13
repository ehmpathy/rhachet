# F24 — four structural refactors of the record path ride a followup pr

## .the fork

the arch review (r011) named four shape changes, none of which moves behavior:

1. a `RepoActorRecord` shape apart from the shared actor manifest, so `rolesCurated` leaves the schema
   every other writer passes `false` into
2. `asRepoActorRecordNext` split into base, deltas and dropped transformers, with an idempotence law
   test and its invariants itemized
3. `invokeInit`'s action split into `setInitForManifest` and `setInitForRecord`, and the domain
   operations it carries (`setKeyrackForRecord` with its skip render, `printKeyrackInitTree`,
   `asPackageSpecifiers`, `setPackageRolesForDeltas`) moved into `domain.operations/init/**`, one per
   file
4. `setRepoActorRecordForInit` returns its report lines; the contract prints them

the i002 round of the same review added three of the same kind:

5. plan, then apply: a pure plan runs every refusal (`-any`, an unknown slug, an ambiguous one) before
   any link moves, so `assertAnyIsKept` in the contract goes away
6. one writer of the package links: the deltas write the record alone, and the record converge links
   and unlinks, so `setPackageRolesForDeltas` and `asPackageSpecifiers` go away
7. the record read returns `{ kind: 'CURATED', roles } | { kind: 'LEGACY' } | null`, so a legacy
   record's raw roles are unreachable and `isRepoActorRecordLegacy` goes away

the i003 round added three more:

8. the hook step scans the budgeted `.this` roles first, and calls the ambient resolver only when one
   is budgeted, so a mod or clone sweep never reads `actors.yml` or the record
9. one always-ambient slug and one predicate (`isRoleAlwaysAmbient`), read by the seed, the converge
   and the ambient read, in place of five bare `'any'` literals
10. the converge builds `slugsKnown` from the record it reads under the lock, so init reads the
    record once

items 5 and 6 are one change: once the plan runs first and one step applies it, the second link
writer and the second `-any` guard have no reason to exist.

- (a) land them in this pr
- (b) land them in a followup pr, caught as a dream

## .taken

(b). each one is a rename or a move across several files and their tests. this pr already carries the
ambient fix, the record, the hook carrier and the snapshot debt, and every one of the four would move
lines a reviewer must re-read with no behavior change to show for it.

## .rework

clean — none is a contract a caller leans on; each lands alone.

## .confidence

80%.

## .where

`.dream/v2026_12_13.refactor.repo-actor-record-shape-and-init-split.md`.

## .verdict

open.
