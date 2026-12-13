# F19: a package role linked outside init is recorded by the next init

## .the fork

`rhx roles link --role x` links a package role and writes no record (S4). the next bare `rhx init`, the
one `prepare:rhachet` runs on every install (S7), converges the record and then unlinks each linked
package role the record does not name. so a hand link is undone, silently, by the next install.

- (a) unlink it, as the converge did: the record is the one list, and a link outside it is drift
- (b) record it: a bare or incremental init adopts each linked package role, as a seed already does
- (c) leave it linked and unrecorded: it boots here (F14 lean b), and a fresh clone never gets it

## .taken

(b). the vision states that a linked package role is a recorded one. the seed already reads the links on a
create or a re-seed, so (b) extends the same rule to a found record, and the links and the record stay
one list. init is still the one writer (S4), and the adoption shows in the pr as a record diff. an absolute
list is the whole set, so it adopts naught. `-x` drops the role and unlinks it, so a removal is never
re-adopted (case=1).

(a) silently undoes a human's act, and the report names naught. (c) lets two machines drift, which is the
defect the record exists to close.

## .rework

clean — one adoption line in `asRepoActorRecordNext`, and its rows in the unit table.

## .confidence

80% — it settles a case the blueprint left implicit, and it borders Q2 (F14): under F14 (a), an adopted
link would still boot, since it is now recorded.

## .where

- `src/domain.operations/actor/repo/asRepoActorRecordNext.ts` — `slugsLinkedAdopted`
- `src/domain.operations/actor/repo/asRepoActorRecordNext.test.ts` — the F19 rows
- `blackbox/cli/brain-dir-boot.journey.acceptance.test.ts` — [t1.3] links lifeguard, and [t4]'s init
  records it rather than unlink it
