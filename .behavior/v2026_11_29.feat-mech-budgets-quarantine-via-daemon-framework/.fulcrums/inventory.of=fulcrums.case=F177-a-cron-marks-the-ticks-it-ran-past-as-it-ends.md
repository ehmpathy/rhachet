# F177 — a cron marks the ticks it ran past as it ends

- **amended by F278**: systemd keeps two runs of one unit apart, and a wake asks for a run of the same cron under an older unit
- **amended by F276**: the entry a timer is for has an id from its install, never its place in the file
- **amended by F218**: a run with no wall that is still alive past its next tick is told of at the stop, before it ends

- **fork**: a cron's run of 75 min on `PT1H`. systemd starts no second instance of a unit that is active, so no wake comes at 60 min to record a
  skip. and the timer fires again the moment the run ends, on a tick an hour old: back to back, for good
  - (a) a wake that only decides, and a unit of its own per run
  - (b) as the run ends, its own wake marks each tick till now as met, with one `skipped` record that says how many
- **taken**: (b), and **one timer per entry**, no longer one per address, so a slow entry never starves a peer role's
- **the rung**: eliminate. (a) adds a unit, a name for it, and a race as it ends. with (b) the timer that fires late finds its tick met, and ends.
  and the lock per cron entry goes: systemd itself runs one instance of a unit at a time
- **probed**, `rhx mech.unit.run.probe`, a timer each 3 s and work of 8 s: with no mark, each run began on a stale tick as the last one ended;
  with it, each began on the first tick after, and said "2 ticks slept through"
- **a wake that is killed mid-run** marks naught, so the next wake runs once, late, as after a sleep
- **amends**: F144, which had one timer per address
- **rework**: clean · **revoke**: two-way, a unit's name is no promise (`[g006]`, exclusions)
- **confidence**: 95%, probed
- **where**: blueprint, contracts 13 and 19, codepath d; `[g006]`, `[i005]`; `case=6`
- **verdict**: best-guessed 2026-12-30, from a peer review
