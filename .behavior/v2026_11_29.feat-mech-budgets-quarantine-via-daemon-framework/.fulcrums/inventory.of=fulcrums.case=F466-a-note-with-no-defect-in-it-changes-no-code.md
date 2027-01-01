---
disputes: arch-opport-decomposition/i003/nitpick.5, arch-hazards-maintenance/i003/nitpick.3, arch-hazards-maintenance/i003/nitpick.5
rework: clean
revoke: two-way
confidence: 91%
verdict: null
---
# F466: a note with no defect in it changes no code

- **the fork:** three concerns say themselves that the code is right. change it anyway, or leave it?
- **taken:** leave it, as in F451. a dispute of each
- reachable: no. none of them names a start that ends in a harm, and each place was read for one
- rational: no. no case was given, and none was found
- relevant: no. none names a line of the wish or the criteria that breaks
- baseless: no. each place was read:
  - decomposition nitpick.5: "not a code fault". `broke` is `InitStepFault[]`, a type with a name and a docblock, `a step of an init that broke, and why`. the note in `syncAndReportBrainDirBoots` says that each is "told here already", which is what the concern asks it to say
  - maintenance nitpick.3: "so it is not a defect", and it calls the order of the checks fine. an `if` with one act and no braces is how this repo writes a guard. whom a quarantine is of comes before why, so one that lacks both is told the first
  - maintenance nitpick.5: "so behavior is right". `setMechKeeperBoxOpen` has one caller in the product, `setMechKeeperBoxesOfReach`, and that one asks only whether the box was opened by this. a box that a marker covers yet and one that was never shut are both as they were, and the word for both says so
- orphaned: no. none, since no work is left behind
- **confidence:** 91%. a later reader of `as-it-was` may want to know why, and can ask for the markers then
- **where:** `syncAndReportBrainDirBoots.ts`, `asMechQuarantineReasonChecked.ts`, `setMechKeeperBoxOpen.ts`
- **verdict:** null
