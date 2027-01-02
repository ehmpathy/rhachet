# S29 — rhachet starts naught; it wires in, and a skill or the brain starts each mech

## .said

rhachet should never start a cron or a sock either. rhx skills always opt those in at the time they're needed. rhachet never starts anything.

yeah, it grants the role full control. otherwise, the role doesnt have it. the only diff is hooks, which rhachet wires into the brain, which it still doesnt wake. the brain does. rhachet just wires them in

## .settled

rhachet starts no process of its own accord: not at boot, not at `rhx init`, not when a supervisor
comes up. it wires each mech in. a hook is fired by the brain; a cron or a sock is set by a skill
that calls `rhx daemon set --mech <slug>` at the time it needs it; a keep is started by any run — a skill, hook, cron, or sock run — whose mech names it in `allow.keep`.
a declared mech grants its role full control of it; a role without the mech has none. no `start:`
field exists.

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` | `.what` point 1; `.how it works` (the daemon framework) |
| `case=6` | [t0], [t5] |
| `case=7` | the fix hints |
| `case=14` | [t1], [t2] |
| `F31`, `F9` | ruled; the reboot rule |
