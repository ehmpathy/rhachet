# F20 — three pin questions, three owners

- fork: one transformer for the pin rule across verbs, which returns one verdict per case (refused, none, a first pin, unchanged, moved), or one owner per question
- taken: one owner per question, since each asks a different one. `withCloneBrainPinGate` asks whether a say meets the pin (any swap, under `refuse-swap`); `isCloneBrainSetRefusedByPin` asks whether a set with no `--pin` is refused; `asCloneBrainPinOutcome` asks which of four moves a set makes. a merged verdict would need a say to carry a `pinFlag` and a `choice` it never has, the seam F13 rejected. each owner reads the pin through `getOneCloneBrainPin` and refuses through `asCloneBrainPinRefusal`
- rework: clean; a merged verdict is one transformer read by the gate and the set
- confidence: 80%; a single entry to cite for the pin invariant would help, and a brief can name all three owners without a merge
- where: 5.1 execution, peer round i006, enroll-impl-arch-defects nitpick.2
- verdict: open
