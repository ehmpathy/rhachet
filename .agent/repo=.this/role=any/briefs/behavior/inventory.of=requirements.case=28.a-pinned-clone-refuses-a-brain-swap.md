# requirement: a pinned clone refuses a brain swap until its pin is lifted

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

- `rhx clone brain set <choice> --pin` sets a clone's brain and records a pin on the clone
- while the pin stands, every other swap rhachet sends to that clone exits 2, with a
  `ConstraintError` that names the pin and the command that lifts or moves it:
  - a `clone say` whose message carries `/model` on any line
  - a `clone brain set` with no `--pin`
- a clone itself, a hook, a peer, and a route all meet the refusal
- the pin is read by `rhx clone brain get`, and lifted by `rhx clone brain unpin`. the brain does not move
- a lift names its lifter, and cautions when the pinned clone lifts its own pin
- a failed `set --pin` restores the prior pin only when the say PROVES non-delivery; when delivery is
  proven or unknown, it keeps the new pin

## .the bound — what the pin does not cover

recorded at the behavior's fulcrums F3 and F10:
- rhachet keeps no owner identity, so any caller in the repo can lift a pin
- a human who types `/model` into the pane, or an edit of the actor's shared settings, moves the
  brain past the pin, undetected

## .clamp

- `src/contract/cli/withCloneBrainPinGate.ts` — the one gate on the say pipe; `execCloneSay` requires a `pinGate`
- `src/domain.operations/clone/brain/isBrainCliModelCommand.ts` — which messages are a swap
- `src/domain.operations/clone/brain/withCloneBrainPinLock.ts` — every pin move runs under one repo mutex
- `src/domain.operations/clone/brain/setCloneBrainChoice.ts` — set, pin, say, and the restore rule
- `src/domain.operations/clone/brain/isCloneSayFailureUndelivered.ts` — the restore fires only on proven non-delivery
- `src/domain.operations/clone/brain/delCloneBrainPinUnderLock.ts` — the lift

## .proof

| tier | test | status |
|---|---|---|
| acceptance | `blackbox/cli/clone.brain.acceptance.test.ts` [case1] — pin set, each swap form refused at exit 2 (say, self, bare picker, spaced, json, set with no `--pin`), unpin, swap allowed; a self-lift is named | ✅ green 2026-12-25 |
| integration | `src/domain.operations/clone/brain/setCloneBrainChoice.integration.test.ts` [t3], [t7], [t8] — a withheld say restores, a delivered or unknown failure keeps the new pin | owed: ci runs it (the local setup needs api keys) |
| integration | `src/domain.operations/clone/brain/delCloneBrainPinUnderLock.integration.test.ts` [t0] — pin set, swap refused, unpin, swap allowed, in one walk | owed: ci runs it |
| unit | `src/domain.operations/clone/brain/isBrainCliModelCommand.test.ts` — a swap on any line, prose that names it mid-line does not | ✅ green 2026-12-25 |
| unit | `src/domain.operations/clone/brain/isCloneSayFailureUndelivered.test.ts` | ✅ green 2026-12-25 |

## .source

the commander, 2026-12-09, in the wish `.behavior/v2026_12_09.feat-clone-brain-pin/0.wish.md`
(ehmpathy/rhachet#929).
