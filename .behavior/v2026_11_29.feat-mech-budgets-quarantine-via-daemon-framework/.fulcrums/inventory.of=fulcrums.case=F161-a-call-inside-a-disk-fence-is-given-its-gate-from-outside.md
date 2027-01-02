# F161 — a skill called from inside a disk fence is given its gate from outside it

- **amended by F326**: the parent inside says the words on its own stderr, with no file; the outer gate writes a hook's `stopped` too
- **amended by F320**: the child sends one message, the command line of the gate it wants, its own; that gate is started outside as it is, with the socket, and speaks for itself
- **fork**: a run with `iron.disk.size` may write in its own dir alone, and so may whatever it calls. the gate of a skill it calls must make
  a node, a lock, a run file, and a record, and each of those writes is denied. F86 said that the outer gate hands down an open file for
  the record. that covers the record, and none of the rest. so:
  - (a) no gate inside a fence: the callee runs in its caller's node, with no budget, strike, or place of its own
  - (b) hand down an open file for each: some eight of them, through every bash, node, and bun in between. node and bun close what they
    were not told to keep, so it would break without a word
  - (c) the inner gate asks the outer one, which is alive and unfenced, over a unix socket: "give this process a gate"
- **taken**: (c). the outer gate starts one more gate of the `join` kind, the one a hook has, for the process that asked
- **probed**, `rhx mech.gate.life.probe`, 2026-12-30: inside the fence a node and a runtime file are denied, and the socket still connects.
  the callee ran in a node of its own, kept its exit 7, was ended at its wall with 124, and was gone once its caller ended. about 1.3 ms
  a call
- **who asks is told by the kernel**, by the pid on the message, never by what the message says
- **what the callee gets**: its place, its caps, its record, its strikes, its quarantine, as any run. its writes stay inside its caller's
  dir, and count there too, since a fence only ever tightens (F86)
- **a keeper called from inside is refused**, exit 2, unstruck: what it leaves alive would be fenced to its caller's dir for life (F87)
- **a kernel to come may fence sockets too.** the fence is written with the rights we name, so a right we don't name is not taken
- **rework**: clean — a listener in the gate, for runs with a disk key alone
- **confidence**: 90%, probed
- **where**: F86, F87; `a004`; blueprint, contract 15
- **amends**: F86, how the record gets out
- **verdict**: best-guessed 2026-12-30, from a peer review
