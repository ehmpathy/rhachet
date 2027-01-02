# F132 — each kill with a time is one strike; kills with no time are one strike per read

- **amended by F329**: past `proc.depth` it is one strike per fill, told by the most tasks the box had, since the count of refused forks isn't the box's
- **amended by F327**: a strike is per breach: kills less than a minute after its first are that one. the count of lines is no longer compared with the count of kills
- **fork**: a kept process is killed at night, more than once. the box's count says how many; does it say when? the strike
  window is one hour (F117), so three kills over a week must not read as three in an hour
- **what the box says**, by `rhx mech.keeper.count.probe`, 2026-12-29: the count is always there. the times are in the
  user's own journal, one line per kill of a slice, on systemd 255
- **taken**
  - the journal has a line per kill: one strike per kill, each at its own time, judged against the window by those times
  - the journal has fewer lines than the count (no journal kept, or an older systemd): one strike for that read, at the
    time of the read, which says how many kills it stands for
  - a fork refused past `proc.depth` has a count and no line: one strike per read
- **why**: a strike with a guessed time could quarantine a keeper for kills a week apart. one strike per read errs toward
  the keeper, and a keeper that breaks each day still meets its third strike once reads fall within an hour
- **rework**: clean — it is one rule in the read
- **confidence**: 75%. low since systemd 249 (ubuntu 22.04) is unprobed
- **where**: F114, F117; `[i008]`; `case=19` [t3]
- **verdict**: best-guessed 2026-12-29. F170 says on which trigg, and that it is so with the keeper's run at work too
