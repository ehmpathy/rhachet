# F183 — ctrl-c ends a run whole, and strikes no one

- **sharpened 2026-12-30**: a ctrl-c on a keeper's call ends that call's first process alone. what the keeper keeps up lives in its box, and stays, with a budget or with none
- **amended by F200**: the run gives its place back as the key lands
- **amended by F201**: only where a budget reaches the run, and only for a signal the caller doesn't ignore

- **probed first**, `rhx mech.signal.probe`, on a real terminal: ctrl-c reaches `rhx`, the gate, and the skill at once. `rhx` is gone within 6 ms, as today,
  so no `💥` can print, and the prompt is back. a skill's `&` child ignores the key, and today it stays alive for good
- **fork**: what does the gate do?
  - (a) die too: the child stays, and the run reads `lost`
  - (b) live, and end the node at once: a skill that cleans up in a trap is cut off, which today it is not
  - (c) live, let the run's first process end by itself for up to 5 s, then end the node, whatever is left in it
- **taken**: (c), for SIGINT, SIGTERM, and SIGHUP alike. one sent to the gate alone is passed on to the run
- **no strike**: whatever is left was cut short, not left behind. the record says `why: interrupted`, one word for "whoever started it ended it"; the
  `caller-gone` of before is the same case, and takes that word too
- **the rung**: constrain. the gate watched its caller already; this is when it acts
- **probed**: with (c), the plain skill is gone at 300 ms, the one with a trap prints its last line and is gone, and one that ignores the key is
  gone by 6 s
- **rework**: clean · **revoke**: two-way
- **confidence**: 93%, probed
- **where**: blueprint, contracts 8, 9, 18, and codepath a; `[i008]`, `[i010]`; usecase 12
- **verdict**: best-guessed 2026-12-30, from a peer review
