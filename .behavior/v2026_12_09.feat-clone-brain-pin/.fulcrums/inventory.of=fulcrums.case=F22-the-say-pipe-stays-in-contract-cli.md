# F22 — the say pipe stays in contract/cli

- fork: move `execCloneSay` (and so the pipe the pin gate guards) into `domain.operations/clone/socket/`, or keep it in `contract/cli` beside the verbs that share it
- taken: keep it. `execCloneSay` composes two `contract/cli` operations (`asCloneSayReachFault`, `sayCloneOrCaptureFault`), so a move to the domain layer means a move of those as well, a refactor of the say surface apart from the pin. the gate itself sits in the domain (`withCloneBrainPinGate`), and the pipe imports it, which is the direction the layers allow. the extraction out of `invokeCloneSay` already sits in pushed commits, so a split into its own commit would need a history rewrite
- rework: clean; a move is three files and their imports, no contract change
- confidence: 80%; the pipe is not a cli contract, so its home is a fair question for a refactor of its own
- where: 5.1 execution, peer round i006, enroll-impl-arch-defects nitpick.4
- verdict: open
