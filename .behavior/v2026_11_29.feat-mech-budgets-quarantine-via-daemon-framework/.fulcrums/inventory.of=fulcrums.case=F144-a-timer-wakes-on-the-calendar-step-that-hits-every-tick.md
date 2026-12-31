# F144 — a cron's timer wakes on the largest calendar step that hits every tick

- **amended by F177**: systemd fires a timer again as a long run ends; the ticks that run passed are marked by then, so that wake ends at once

- **fork**: ticks count from one fixed monday, so `PT5H` falls at other hours each day, and a systemd calendar can't say
  that. (a) rewrite the timer after each run; (b) wake on a step that hits every tick, and end at once where it is no tick;
  (c) refuse any duration that does not divide a day or a week
- **taken**: (b). `PT1H`, `PT20M`, `P1D`, and `P1W` divide a day or a week, so each wake is a tick. `PT5H` wakes each hour,
  and four of five wakes end at once
- **why not (a)**: a run that dies before it rewrites its timer ends the cron for good. **why not (c)**: `g006` promises `PT5H`
- **what follows**: `Persistent=true` gives one run after a sleep; `AccuracySec=1s`, since the default lets a tick drift a
  minute
- **rework**: clean — the text of one unit file
- **confidence**: 85%
- **where**: F102, F67; `g006`; usecase 9
- **verdict**: best-guessed 2026-12-29
