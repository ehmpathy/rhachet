# F14 — the brain invokers keep the extant register signature

- fork: a peer flagged that `invokeCloneBrain`, `invokeCloneBrainGet`, `invokeCloneBrainSet`, and `invokeCloneBrainUnpin` destructure `{ brain }` / `{ clone }` in the signature, where `rule.require.input-context-pattern` asks for `(input: …)`
- taken: keep the extant form. every commander register in `src/contract/cli/` has it (`invokeClone = ({ program })`, `invokeCloneSay = ({ clone })`, `invokeEnroll = ({ program })`); four new registers in a second shape would split one convention in two. the peer named this tradeoff itself
- rework: clean; a repo-wide switch is a mechanical rename, best done for every register at once
- confidence: 90%; the convention is read from every peer file in that dir
- where: 5.1 execution, peer round i002, arch-hazards-behavior nitpick.3
- verdict: open
