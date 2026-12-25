# F18 — two slash classifiers trim apart

- fork: one classifier for "is this a slash command" shared by the pin gate and the `enqueued` advisory, or one per purpose
- taken: one per purpose, since each errs toward the opposite side. the pin gate (`isBrainCliModelCommand`) trims: an untrimmed miss lets `  /model x` past the pin, a bypass. the advisory (`isBrainCliClientCommand`, extant on main) does not trim: a false "the client took it" stops a verify the caller needed, so it answers false off index 0. a single classifier would force one of the two onto its unsafe side
- rework: clean; a merge is one op and two call sites, should a measurement show how the client reads a led-by-space slash
- confidence: 85%; the client's read of a space before the slash is unmeasured, which is why each side picks its own safe error
- where: 5.1 execution, peer round i005, enroll-impl-arch-defects blocker.5
- verdict: open
