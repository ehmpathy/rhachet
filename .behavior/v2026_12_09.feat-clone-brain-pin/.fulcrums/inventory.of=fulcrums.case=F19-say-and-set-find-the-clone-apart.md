# F19 — say and set find the clone apart

- fork: one shared "find the live clone" op for `clone say` and the brain verbs, or a find per verb over a shared live check
- taken: a find per verb, one live check. `clone say` takes a required address (`getOneCloneByAddress`); `clone brain set` and `unpin` take an optional `--clone` that defaults to the clone the call runs inside (`getOneCloneBrainTarget`). both then ask the same `getCloneLiveSocketPath`, so the reach rule has one owner already
- rework: clean; a shared op is one wrapper over the two finds
- confidence: 85%; the finds differ on the one input each verb's contract settles, a required address versus a default to self
- where: 5.1 execution, peer round i005, enroll-impl-arch-defects nitpick.1
- verdict: open
