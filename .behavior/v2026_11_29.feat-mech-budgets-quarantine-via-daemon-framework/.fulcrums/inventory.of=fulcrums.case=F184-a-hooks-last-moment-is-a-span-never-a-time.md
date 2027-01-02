# F184 — a hook's last moment is passed as a span, never as a time

- **amended by F271**: one moment is passed, when a hook began, and both its sides read it from `/proc/uptime`
- **amended by F242**: the span is the slowest timeout in the event's own lines of the manifest, 60 s at least, less what the dispatcher has used
- **fork**: `--by <seconds since boot>` was a time, so the dispatcher and the gate had to read one clock. bash can read `/proc/uptime`, which counts a
  laptop's sleep; the kernel clock a gate waits on does not. after one sleep the deadline lands hours late, and claude ends the dispatcher first
  - (a) name one clock for both sides
  - (b) pass how long is left: `--within <seconds>`, counted by the gate from its own start
- **taken**: (b)
- **the rung**: eliminate. with no time passed there is no clock to agree on. the few ms between the two starts sit inside `hookWireMargin`
- **time asleep never counts** toward `time.wall`, or toward any wait of the gate: it waits on the clock that stops while the box sleeps
- **amends**: F168, the shape of its second clock
- **rework**: clean · **revoke**: two-way
- **confidence**: 95%
- **where**: blueprint, contracts 8 and 20, codepath b; F168
- **verdict**: best-guessed 2026-12-30, from a peer review
