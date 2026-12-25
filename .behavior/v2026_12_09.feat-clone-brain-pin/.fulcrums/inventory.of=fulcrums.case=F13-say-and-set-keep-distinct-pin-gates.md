# F13 — say and set keep distinct pin gates

- fork: a peer asked for one shared guard op for `clone say` and `clone brain set`, since the two compose the pin check differently
- taken: two named gates, one refusal. `say` asks `getOneCloneBrainPinAgainstMessage` (a pin refuses any brain swap); `set` asks `isCloneBrainSetRefusedByPin` (a pin refuses a set only without `--pin`). the rules differ on purpose: `set --pin` is the owner's move of the pin itself, so it must pass the gate a plain swap meets. both read the pin through `getOneCloneBrainPin` and throw through `asCloneBrainPinRefusal`, so the read and the refusal each have one owner
- rework: clean; a merged gate is one new op and two call-site edits
- confidence: 85%; a merged gate would need a `pinFlag` that `say` never has, which reads as a seam in the wrong place
- where: 5.1 execution, peer round i002, arch-opport-decomposition nitpick.2
- verdict: open
