# F13 — say and set keep distinct pin gates

- fork: one shared pin guard on the say pipe, or a guard per verb (`clone say` and `clone brain set` meet the pin by different rules)
- taken: one gate on the pipe, with a required choice. `execCloneSay` takes `pinGate: 'refuse-swap' | 'owner-moves-pin'` and runs every dispatch through `withCloneBrainPinGate`. `clone say` passes `refuse-swap` (a pin refuses any brain swap); `clone brain set` passes `owner-moves-pin`, since its own rule (`isCloneBrainSetRefusedByPin`) refused or moved the pin first, under the pin lock. a new caller of the pipe cannot compile without a decision, so no verb reaches a pinned brain by omission
- rework: clean; the gate is one op, and each call site names its choice
- confidence: 90%; the gate's choice is the one seam the two verbs truly differ on
- where: 5.1 execution; raised at peer round i002 (arch-opport-decomposition nitpick.2), re-raised at i005 (enroll-impl-arch-defects blocker.1)
- verdict: superseded at i005: the per-verb guards were merged into the one gate on the pipe
