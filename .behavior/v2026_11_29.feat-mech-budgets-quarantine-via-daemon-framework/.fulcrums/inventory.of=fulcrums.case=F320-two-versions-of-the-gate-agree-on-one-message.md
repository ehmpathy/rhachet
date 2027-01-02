---
rework: clean
revoke: two-way
---
# F320 — two versions of the gate agree on one message, and on no flag

- **fork**: from inside a disk fence, a callee asks its caller's gate, outside, to start a gate for it (F161). the two may be of different worktrees, and so of different versions. what must they agree on?
  - (a) the flags: the outer gate reads them, swaps the descriptors for its own, and adds what a `join` needs. each flag then only ever gains, by a rule and a test
  - (b) one message and one descriptor
- **taken**: (b)
  - the child inside sends the whole command line of the gate it wants, its own `mech.gate`, as `join --over 3 …`
  - the outer gate starts that command as it is, with the socket as fd 3 and naught else open. it reads no flag, and never speaks on the socket
  - both ends of the socket are then the callee's own gate, inside and outside: one version, so what they say to each other is its own affair
  - who asked is read from the kernel, `SO_PEERCRED`, by the gate that was started. it names the pid that connected, however the socket was handed on: probed, `rhx mech.fence.call.probe`
- **why not (a)**: a table of which flags are descriptors, a swap, and a rule over years of versions, where a slip reads as `unable` and the callee runs unwatched
- **what it costs**: naught at run time. a later form of that one message has to stay readable by every older gate, so it has none: it is a list of words, and stays that
- **the rung**: eliminate
- **amends**: F161, F314
- **confidence**: 94%
- **where**: blueprint, contracts 8 and 15, codepath a
- **verdict**: best-guessed 2026-12-30, from a peer review
