# F280 — two crons alike are paired one by one

- **fork**: F279 has two crons of one skill and period, one of them edited, wait for an init, and the new ones take over the old one's last tick. but a new timer has no stamp, so systemd counts from now and fires naught for a tick that is past. a `P1W` cron loses its week all the same
  - (a) the sync starts such a cron's service once, where the tick it took over isn't met: one more step, for a part that was added a round ago
  - (b) pair them by whatever is left on either side, so none waits and there is no tick to take over
- **taken**: (b). a cron owes no event, only its tick. each of those two is declared here, for that very skill and period, so whichever of them an id runs is right to run
  - with one installed and two declared: the installed one runs the first, and the other isn't installed till an init, as any new one
  - a sock's entry stays as F279 has it, since what it owes was meant for one call
- **the rung**: eliminate. the wait, the take-over of a tick, and its place in `daoMechCronTick` are gone
- **what it costs**
  - the second of the two has its first tick after the init, as any new cron
  - two alike, both edited between their two wakes of one tick: one call may run twice at that tick, and the other not. once
- **amends**: F272, F276, F279
- **rework**: clean · **revoke**: two-way
- **confidence**: 92%
- **where**: blueprint, contract 7, codepaths d and f; usecase 9; matrix 8; `[i012]`
- **verdict**: best-guessed 2026-12-30, from a peer review
