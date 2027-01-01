---
rework: clean
revoke: two-way
disputes: ergo-acceptance-journey-coverage/r004/nitpick.1
confidence: 60%
verdict: null
---
# the pin at the delta re-derive site is walked, and no scenario I built reddens it

- claim of the reviewer: the pin at `syncBootsForBrainDirs.ts` line 121 has no case that goes red on revert.
- taken: dispute. `init.native-roles` [case4] walks a delta actor (`enroll claude --roles -any`, then `init`) over a shared slug, and asserts its recorded roles are pinned refs. with the pin at line 121 reverted to bare slugs, rebuilt, [case4] stayed green (25 passed). so the walk is in, and no scenario I could build reddens the pin there.
- reachable: no. no scenario of a delta actor over a shared slug turned red with the pin reverted.
- rational: no. a break needs a re-derive that rewrites a record, and a re-derive to the same set writes none.
- relevant: no. the promise (a native role of a shared slug never re-enters a delta actor) is walked by [case4], and the pin is unit-proven by `asRoleSlugsOfRefsPinned.test.ts`.
- baseless: no. the revert was built and run.
- reckless: no. a wrong call leaves one pin with no clamp, and no data is lost.
- orphaned: no. none, the dispute leaves no work behind, and the wisher may rule the pin redundant.
- rework, clean: one line at the site, or none.
- revoke, two-way.
- confidence 60%: the scenario that needs the pin may be one I did not build. the wisher may know it.
