# F259 — a run is over with its hook only where the hook ran out of time

- **amended by F263**: `timedout` is a file the gate has open; such a run ends by the word `timedout`, and leaves no `stopped`
- **fork**: F254 made the hook's shell a caller of the `rhx` inside it, so a run ends as that shell is gone. but a hook may send its `rhx` to the background and end well, as one that warms a cache does, and that run goes on today
  - (a) as F254: the shell is gone, so the run is
  - (b) the run ends only where the watchdog ended that shell
- **taken**: (b). the dispatcher's watchdog writes `timedout` in that call's private dir before it ends the shell, and the gate reads that dir, `--under <dir>`, once the shell is gone. with no such file, the run goes on to its own end, under its own budget
- **the rung**: constrain F254's own part. to eliminate it brings back a hung run that no one waits for, and that fills a guard's width
- **amends**: F254, F246
- **rework**: clean · **revoke**: two-way
- **confidence**: 93%
- **where**: blueprint, contracts 8, 20, codepaths a, b; usecase 8
- **verdict**: best-guessed 2026-12-30, from a peer review
