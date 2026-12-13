## .what

a dedicated pr: give the repo actor record its own shape, and split init's record path. no behavior
changes. each item moves code a reviewer must re-read, so the set rides alone, after #619 lands.

found by the arch reviews of `.behavior/v2026_10_18.fix-native-roles-not-ambient` (fulcrum F24). items
2 (the law test), 4, 9 and 10 already landed in that pr.

## .scope

1. `RepoActorRecord` with its own parse and write; `rolesCurated` leaves the shared actor manifest that
   every other writer passes `false` into
2. `asRepoActorRecordNext` split into `asRecordBase` · `asRecordWithDeltas` · `asRecordDropped`; each
   invariant (`any` present while its dir exists, result ⊆ known slugs, idempotent) itemized with an id
   the tests cite. the idempotence law test exists and stays green
3. `invokeInit`'s action split into `setInitForManifest` and `setInitForRecord`; `setKeyrackForRecord`,
   `printKeyrackInitTree`, `asPackageSpecifiers`, `setPackageRolesForDeltas` move to
   `domain.operations/init/**`, one per file
4. (items 5 and 6 of F24, one change) plan, then apply: a pure plan runs every refusal (`-any`, unknown,
   ambiguous) before any link moves; the deltas write the record alone, and the record converge is the
   one writer of the package links. `assertAnyIsKept`, `setPackageRolesForDeltas` and
   `asPackageSpecifiers` go
5. the record read returns `{ kind: 'CURATED', roles } | { kind: 'LEGACY' } | null`;
   `isRepoActorRecordLegacy` goes
6. the hook step scans the budgeted `.this` roles first, and calls the ambient resolver only when one is
   budgeted, so a mod or clone sweep never reads `actors.yml` or the record

## .bounds

- no output, exit code, or record content changes; every acceptance snapshot stays byte-identical
- the `execUpgrade.test.ts` mock of `setRepoActorRecordForInit` gives way to an integration suite once
  item 3 gives the record path its own operation

## .done when

- each item landed, with its unit or integration test
- the `init.*`, `enroll.ambient-is-the-record` and `actor` acceptance suites green, snapshots unchanged
