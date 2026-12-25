# F15 — the pin records the choice as typed

- fork: refuse a choice the brain-cli does not know, or pin the choice as the caller typed it
- taken: pin it as typed. the brain names belong to the brain-cli, and its catalog grows with each release, so a rhachet list of known names would go stale silently and refuse a real one (the same reason `isBrainCliClientCommand` tests a prefix, not a list). a mistyped pin is visible at once: the set tree and `clone brain get` both print the pinned choice, and `clone brain set '<right>' --pin` moves it or `clone brain unpin` lifts it. the `--pin` help says the choice is pinned as typed, and `setCloneBrainChoice.integration.test.ts` [t5] locks it
- rework: clean; a validation step is one check before the pin write, should the brain-cli ever publish its names
- confidence: 75%; the brain-cli answers an unknown `/model` in its own pane, which rhachet does not read back
- where: 5.1 execution, peer round i005, enroll-impl-behavior-intent blocker.2
- verdict: open
