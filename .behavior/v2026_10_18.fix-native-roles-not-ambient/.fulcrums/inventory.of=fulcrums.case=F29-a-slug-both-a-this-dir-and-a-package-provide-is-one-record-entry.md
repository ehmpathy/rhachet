# F29 — a slug that both a `.this` dir and a package provide is one record entry

## .the fork

the record names roles by bare slug. when `.this/role=mechanic` and a package `mechanic` both exist, a
recorded `mechanic` makes both ambient.

- (a) one entry, both roles; the record stays a list of bare slugs
- (b) key `.this` entries as `.this/<slug>`, so the two are apart in the record
- (c) refuse the collision at init, with a named fix

## .taken

(a). no repo has been seen with a native lens that shares a package role's slug, and a `.this` role
named after a package role reads as a local extension of it, which a human who records the slug
likely wants to boot. (b) changes the record's schema, which every actor manifest parse reads (F23
kept that schema still). (c) refuses a repo that may want both.

## .rework

dirty for (b): a schema change with a migration of every tracked record. clean for (c): one refusal
and its snapshot.

## .confidence

65%. the wish says only `any` is ambient among native roles; under (a) a lens that shares a package
slug breaks that for its one slug.

## .where

`src/domain.operations/actor/repo/asAmbientRoleRefs.ts`; `asPackageSpecifiers` in
`src/contract/cli/invokeInit.ts` names the collision.

## .verdict

open.
