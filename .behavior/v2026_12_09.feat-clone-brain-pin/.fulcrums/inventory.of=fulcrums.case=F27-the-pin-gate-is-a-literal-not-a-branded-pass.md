# F27 — the pin gate is a literal, not a branded pass

- fork: let `owner-moves-pin` stay a string literal in the `CloneBrainPinGate` union, or make it a branded pass that only the locked section can mint
- taken: the literal. the gate guards against an unintended swap, not a caller set on one (F3): any caller in the repo can already `unpin` and then swap, so a brand would close no path a caller cannot take in the open. the literal is minted in one place (`setCloneBrainChoice`, typed `Extract<CloneBrainPinGate, 'owner-moves-pin'>` on its `sayToClone` context), and `execCloneSay` requires a gate, so a new say caller must choose one
- rework: clean; a brand is a type and one constructor
- confidence: 80%; a brand would make the mint grep-proof, at the cost of a type a reader must learn
- where: 5.1 execution, peer round i007, enroll-impl-arch-defects nitpick.5
- verdict: open
