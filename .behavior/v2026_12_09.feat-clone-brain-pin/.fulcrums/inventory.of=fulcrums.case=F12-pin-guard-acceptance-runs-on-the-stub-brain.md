# F12 — the pin guard acceptance runs on the stub brain

- fork: `clone.brain.acceptance.test.ts` enrolls a rich stub brain behind a real pty. a peer read `rule.forbid.faked-or-quarantined-acceptance` as a call to move it to integration, or to add a real-brain twin
- taken: keep it at acceptance, on the stub. the contract it proves is rhachet's own: the cli refuses a brain swap before a byte reaches the pty, and `set --pin` writes and restores the pin. the stub is the brain-cli the pty hosts, never a fake of the code under test; the build, the cli binary, the socket, and the pty are all real. a real brain would answer the same, since the guard sits before the dispatch, and a real-brain run costs a live api call per case
- the say pipe the set reuses already has real-brain coverage under `rule.allow.acceptance-spawns-real-brain-cli` (the `clone.*.realbrain` suites)
- rework: clean; a real-brain twin can be added as one more suite with no change to this one
- confidence: 85%; the rule's own exemption for a stub at the far side of a real pty is read, not measured
- where: 5.1 execution, peer round i002, repo-rules nitpick.6
- verdict: open
