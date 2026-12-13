# F23 — the legacy discriminator stays the `rolesCurated` mark; no schema bump

## .the fork

an older rhachet, run against a repo whose record this release curated, rewrites the repo actor's
`actor.json` whole at enroll: the linked roles, no `rolesCurated`. the next init reads it as legacy and
re-seeds, so a curated `.this` lens leaves the record.

- (a) keep the `rolesCurated` mark as the discriminator
- (b) bump `ACTOR_MANIFEST_SCHEMA_VERSION` and key legacy on "version below N", so an older reader of
  the record fails loud on a newer schema

## .taken

(a). the clobber is loud and recoverable at three points:

- the record is tracked and line-diffable (one role per line), so the rewrite shows in `git diff`
  before it can land
- the next init names each dropped lens beside the `rhx init +<slug>` that restores it
- a repo pins rhachet as a devDependency, so `rhx` resolves the repo's own version. an older binary
  runs only from a stale global install

(b) needs the older binary to read the record before it writes, which the prior enroll path does not
do, so a bump would not stop the rewrite. it would also turn every older reader of any actor manifest
into a hard failure, a cost for every teammate mid-upgrade.

## .rework

clean — a schema bump and a version predicate in `asActorOndiskManifestFromJson`, plus a clamp.

## .confidence

75%. a reviewer may still want the older binary refused outright.

## .where

`src/domain.operations/actor/repo/asRepoActorRecordCuratedRolesOrNull.ts` (the mark) ·
`src/domain.operations/init/record/setRepoActorRecordForInit.ts` (the drop report).

## .verdict

open.
