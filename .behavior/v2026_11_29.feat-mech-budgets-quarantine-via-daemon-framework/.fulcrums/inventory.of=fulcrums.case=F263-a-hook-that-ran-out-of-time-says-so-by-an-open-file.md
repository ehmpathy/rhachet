# F263 — a hook that ran out of time says so by a file its gate has open

- **amended by F304**: that byte is written by the hook's own gate, given `--shell`, and by the watchdog only where there is none
- **amended by F267**: an `rhx` that starts once the dir is gone is that hook's still
- **fork**: F254 gives an `rhx` inside a hook a small private dir, and F259 has the gate look there for `timedout`. no line says who removes that dir, and either answer breaks one of the two: left, the temp dir fills; removed as the dispatcher exits, a gate that looks a moment later
  finds none and lets a hung run go on. and an old-form guard that only timed out is allowed or denied by whether `stopped` was written before the dispatcher merged
  - (a) remove the dir only once each gate is done: the dispatcher would wait on them
  - (b) the dispatcher makes `timedout` empty, the gate opens it as it starts, the watchdog writes a byte; the dispatcher removes the dir as it exits
- **taken**: (b), and the gate then ends the run by the word it has for that already, `timedout`, in place of `interrupted`
  - `execMechRun` writes no `stopped` for that word. so `stopped` always says that an `rhx` was stopped for a cause of its own, and there is no race left: a guard that only ran out of time passes, as today
  - a guard whose `rhx` breached its budget, and whose line then ran out of time, is denied. so "`timedout` wins" is not taken: that breach came first, and someone wrote that budget
- **the rung**: reuse, of the open file and of the word
- **amends**: F254, F259
- **rework**: clean · **revoke**: two-way
- **confidence**: 93%
- **where**: blueprint, contracts 8 and 20, codepath b
- **verdict**: best-guessed 2026-12-30, from a peer review
