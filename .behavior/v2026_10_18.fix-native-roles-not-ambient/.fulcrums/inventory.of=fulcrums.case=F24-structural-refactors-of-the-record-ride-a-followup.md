# F24 — structural refactors of the record path: this pr, or a dedicated pr

## .the fork

the arch reviews (r011, i001 to i003) named ten shape changes to the record path. none moves behavior:

1. a `RepoActorRecord` shape apart from the shared actor manifest, so `rolesCurated` leaves the schema
   every other writer passes `false` into
2. `asRepoActorRecordNext` split into base, deltas and dropped transformers, with an idempotence law
   test and its invariants itemized
3. `invokeInit`'s action split into `setInitForManifest` and `setInitForRecord`; the domain operations
   it carries move into `domain.operations/init/**`, one per file
4. `setRepoActorRecordForInit` returns its report lines; the contract prints them
5. plan, then apply: a pure plan runs every refusal before any link moves; `assertAnyIsKept` goes
6. one writer of the package links: the record converge; `setPackageRolesForDeltas` and
   `asPackageSpecifiers` go (one change with 5)
7. the record read returns `{ kind: 'CURATED', roles } | { kind: 'LEGACY' } | null`
8. the hook step scans the budgeted `.this` roles first, and resolves the ambient set only when one is
   budgeted
9. one always-ambient slug and one predicate in place of the bare `'any'` literals
10. the converge builds `slugsKnown` from the record it reads under the lock

- (a) land all ten in this pr
- (b) land the small ones here; plan the moves across files as one dedicated, titled pr
- (c) catch them all as a dream

## .taken

(b). `rule.forbid.deferrals-short-of-a-dedicated-pr` allows a deferral only as a dedicated pr, never a
dream, so (c) is out.

- landed here: 4, 9, 10, and the law test of 2 (`asRepoActorRecordNext.test.ts`, one law case per
  converge case; `setRepoActorRecordConverged` [case4] clamps 10)
- the dedicated pr: 1, the split of 2, 3, 5+6, 7, 8. title: `refactor(init): give the repo actor record
  its own shape, and split the init record path`. bounded scope and done-when:
  `appendix/followup.F24.dedicated-pr.md`; queued as a gh issue (radio record `b429d7a7c33376a3`).
  each item moves code across several files and their tests, with no behavior to show for it; 8 turns
  the hook carrier's ambient input into an async resolver across ~17 call sites

## .rework

clean — none is a contract a caller leans on; every acceptance snapshot stays byte-identical.

## .confidence

85%. the line between "small" and "move" is a judgment; each landed item touched one module and its test.

## .where

- landed: `isRoleAlwaysAmbient`, `setRepoActorRecordConverged`, `setRepoActorRecordForInit`,
  `invokeInit`, `execUpgrade`, `asRepoActorRecordNext.test.ts`
- planned: `appendix/followup.F24.dedicated-pr.md`

## .verdict

four landed in this pr; the rest planned as one dedicated pr, after the 5.3 peer review ruled a dream
a deferral.
