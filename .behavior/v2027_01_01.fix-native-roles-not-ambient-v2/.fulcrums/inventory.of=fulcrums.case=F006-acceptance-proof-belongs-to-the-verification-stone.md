---
rework: clean
revoke: two-way
disputes: 5.1.execution.from_vision/i001/r008.blocker.1, r008.blocker.2, r008.blocker.3, r008.blocker.4, r009.blocker.1, r009.blocker.2, r009.blocker.3
confidence: 80%
verdict: null
---
# F006 — the acceptance proof and the snapshots are owed by the verification stone

## .the fork

three peer lanes (`behavior-intent-coverage`, `ergo-friction-hazards`) grade seven blockers on one fact:
this execution stone ships the unit proof, and the acceptance proof, the integration proof and the
snapshot resnap are named in its yield as owed at `5.3.verification`.

- (a) dispute: the route orders execution (5.1) before verification (5.3), and 5.3 is where those proofs are
  a deliverable. the execution stone owes the code and the unit proof of the transformers it adds.
- (b) concede: build the acceptance tests and resnap now, inside 5.1.

## .taken

(a), on the three tests of #966 and the route's own order.

- **reachable**: yes. the proof is absent from the tree at this stone.
- **rational**: no, as a defect of this stone. the verification stone is next and cannot pass without the
  proof, so the proof cannot ship absent; only its order is in question.
- **relevant**: no. the stone's own text says "execute the vision directly" and track progress in the
  yield; its guard reads `src/**/*` and the yield. acceptance, integration and snapshots are the text of
  `5.3.verification`.

the three tests of the wish stand proven at the unit grain: case 1 t1 (no manifest gives `.this/any` alone),
case 1 t2 (every native role stays linked for a name), case 1c (a manifest that lists `.this/any`).

the credential wall (r008.blocker.4, r009.blocker.1) covers the integration tier only. the acceptance tier
of this repo runs with no provider key (`test.acceptance.credfree`), so the wall bars none of the
proof the three tests need.

## .orphaned

- baseless: no. i read the stone text, its guard, and the yield's todos, and ran the unit tiers.
- reckless: no. the proof is owed by name at the next stone, and a wrong call costs a round, not a shipped harm: 5.3 and the release gate sit between here and any release.
- orphaned: no. none, each owed proof is named in the yield's todos with its stone (5.3.verification).

## .rework

clean: (b) is a set of acceptance tests and snapshots, built at 5.3 all the same.

## .revoke

two-way.

## .confidence

80%. the doubt is whether the reviewers read "owed at 5.3" as "never built"; 5.3 does not pass without it.

## .where

`5.1.execution.from_vision.yield.md` (the todos), `inventory.of=requirements.case=30`.

## .verdict

(a), confirmed by the wisher on #966, 2027-01-01: the new case of the same-slug suite is the owed acceptance proof for the two entries, and ci proves the tiers that need the absent keys. the snapshots of `init.full` and `enroll.acceptance` are read and resnapped at 5.3.
