# F37 — a repo actor on an unsupplied brain gets no record from init

## .the fork

F31 makes init findsert the repo actor's `actor.json` under `.agent/actors.yml`, so the per-actor
hook pass derives its claude hooks before any enroll. an `ambient:` actor may declare a brain rhachet
does not supply (`brain: codex`). then the hook pass refuses that brain, and init exits 1, where
main exits 0 and lets the enroll refuse the brain by name.

- (a) no record for an unsupplied brain: the findsert skips it. init exits 0; an enroll still refuses
  the brain by name; an absent record already reads as the actor's seed, so `actor list` shows it
- (b) a record, and the hook pass skips an actor on an unsupplied brain with a report entry of its
  own. one more outcome kind in the report, and a record that feeds no reader
- (c) a record, and init fails loud on the unsupplied brain. it breaks an `actors.yml` that main
  accepts, and refuses at init what enroll already refuses at the moment it matters

## .taken

(a). the record exists only for the hook pass, and an unsupplied brain has no hooks to derive; the
skip sits at the one new cause (`findsertRepoActorRecordOndisk`) and adds no report shape.

proof: `enroll.actors-yml.integration` [case5] — red (5 failed, `fixture init failed`) before the
skip, green after; `isBrainSupported` has its own caselist.

## .rework

clean — one guard in one findsert; (b) is a local change to the hook pass report.

## .confidence

80%. derived from F31 and main's case5 contract; the wisher has not ruled on an unsupplied brain.

## .where

`src/domain.operations/init/boots/findsertRepoActorRecordOndisk.ts` ·
`src/domain.operations/brain/isBrainSupported.ts`.

## .verdict

settled by the director, 2026-12-13: a brain rhachet does not support gets no record, so init keeps
its prior exit 0 for those repos; concur.
