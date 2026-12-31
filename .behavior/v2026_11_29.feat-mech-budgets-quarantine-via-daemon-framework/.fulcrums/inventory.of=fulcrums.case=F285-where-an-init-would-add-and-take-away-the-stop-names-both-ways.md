# F285 — where an init would add and take away, the stop names both ways out

- **fork**: on a plain checkout of an older commit, a cron the branch took out is "declared, not installed". so our stop asked for the init that brings it back, and that retires each newer entry
  - (a) as it was: a clone runs that init unasked
  - (b) no stop asks for an init on such a checkout: one whose branch did swap an entry for another is never told
  - (c) where the plan of an init has both an `add` and a `go`, name both ways out: leave it, or run the init
- **taken**: (c). where it only adds, it says to run the init, as ever: an older commit that only has more can't be told from an entry someone just wrote
  - hooks count with crons and socks, by `getOneRoleHookChanges`: the same init swaps a newer guard for an older one. while git is midway, no stop asks for an init for any of the three
  - a hook that goes and was declared under `hooks.onBrain` isn't seen, since that stands in a package's code, which no stop loads. such an init's readout names it
- **the rung**: reuse. the plan (F283) says so already, `getOneRoleHookChanges` does for hooks, and the wait's notice has these words (F266)
- **amends**: F217, F277
- **rework**: clean · **revoke**: two-way
- **confidence**: 91%, since a clone may read "leave it" where someone did swap two entries on purpose; the words say which is which, and the next stop asks again
- **where**: blueprint, contracts 13 and 16, the notices' tests; usecase 9; matrix 8; `[i012]`
- **verdict**: best-guessed 2026-12-30, from a peer review
