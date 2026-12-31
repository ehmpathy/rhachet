# F164 — a cron's timers spread over 30 s, by worktree

- **fork**: ticks fall at the same instant in every worktree, so fifty worktrees on one box start fifty runs in one second, at each hour. no
  cap spans worktrees (F136). (a) leave it; (b) each worktree's timer wakes a little later than the tick, by a fixed share of its own
- **taken**: (b), by systemd's own `RandomizedDelaySec=` with `FixedRandomDelay=true`: the delay comes from the unit's name, which has the
  worktree in it, so it is the same at each tick. at most 30 s, and never more than half the step the timer wakes on
- **what a run reads** is the tick itself, on the hour, whatever second it woke. `[g006]` leaves the jitter unpromised
- **rework**: clean — two lines of the unit
- **confidence**: 88%
- **where**: F136, F144; `[g006]`; blueprint, contract 13
- **verdict**: best-guessed 2026-12-30, from a peer review
