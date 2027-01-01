---
disputes: mech-test-intent/i001/blocker.16
confidence: 93%
---
# F242 — claude is told one long limit, and the dispatcher keeps the short one

- **fork**: F168 writes claude's timeout into the dispatcher's command as a third word. an enroll reads that command, and one of any rhachet before this one throws on a command that isn't four words. so a checkout with the new settings file and the
  old `node_modules`, as after a pull, could enroll no one
  - (a) teach the parser of this version five words: the older ones are out there, and still throw
  - (b) take the word away: tell claude one figure, long, the same for each event, and let the dispatcher work out the short one from its own manifest
- **taken**: (b)
  - claude is told `hookWire`, 10 min, and `hookWireMargin` more, for each event. the slowest of the 27 hooks this repo has today asks for 60 s. a hook that asks for more than 10 min raises it, as one past 60 s does today
  - the dispatcher ends every hook of an event itself, past the slowest timeout in that event's lines of the manifest, 60 s at least: the figure claude is told today, from the file it is made from
  - the command stays the four words it is
- **what else it cures**: a wall raised past 60 s binds at the next event after an init. F168 needed a fresh clone for that
- **what it costs, said plainly**: a clone up since before the upgrade was told 65 s. a hook that is first given more than 60 s after that is cut by claude there, till that clone ends
- **the rung**: eliminate, of F168's third word
- **amends**: F168, F184
- **rework**: clean · **revoke**: two-way
- **confidence**: 93%
- **where**: blueprint, contracts 8, 18, and 20, codepath b
- **verdict**: best-guessed 2026-12-30, from a peer review
- rational: no. 605 is `hookWire` (PT10M, 600 s) plus `hookWireMargin` (PT5S), as 65 was 60 plus 5, so the figure is derived from the limit and is no slip of a multiplier.
- relevant: no. claude is told one long figure and the dispatcher works out the short one, as F242 and the blueprint say.
- baseless: no. read `HOOK_DISPATCH.timeoutFloorSeconds`, `asHookDispatchersOfRules.test.ts`, and `asHookDispatcherTimeoutSeconds.test.ts`, which assert the formula by the constants.
- reckless: no. a figure in a test is restored by one edit.
- orphaned: no. none, the formula is asserted by the constants in two suites.
