# F9 — the guard trims leading whitespace

- fork: `isBrainCliClientCommand` tests `/` at index 0 with no trim, because a false "client command" there is a false assurance. the pin guard faces the opposite cost: a false refusal is loud and cheap, a false pass moves a pinned brain
- taken: trim, then test for `/model`
- rework: clean
- confidence: 85%; whether the brain-cli takes `' /model x'` as a command is unmeasured, and the trim makes the answer irrelevant
- where: case=2 [t1b]
- verdict: open
