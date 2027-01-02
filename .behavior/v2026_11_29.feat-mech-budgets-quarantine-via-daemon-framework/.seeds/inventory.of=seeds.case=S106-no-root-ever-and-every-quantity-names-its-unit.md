# S106 — no root, ever; and every quantity names its unit

## .said

2026-12-28, on how to enforce a disk size:

> no root access is a hard invariant. but maybe theres a better way we can enforce this? i.e., we could
> require that the process chain must only write through our supplied skills if it has a disk size
> constraint? probably wont work easily seems heavy handed. maybe there are better ways to enforce
> this? i dont like the timer, sounds like a waste of cpu;

on a disk rate where `io` is not delegated:

> lets see if there's a way to support it. if not, we can simply failfast and warn that we dont support
> these caps yet, but intend to when we find a better way in the future. hopefully there is a way
> already though;

on units for the cron and sock limits too:

> 100% , lets make that an invariant too ; always use iso-quants with clear units

and then:

> fanout and use bhrowser research to find options for disk size enforcement ; (disk size is more
> important than disk speed, disk speed is a bonus)

on landlock, with its two consequences (a confined skill confines what it starts; the cap is per
worktree):

> that sounds great !

on a capped writer that a skill reaches through a pipe:

> explain ? [...] that would be cool

## .settled

- landlock confines a mech with a disk size; what it starts is confined with it; the cap is per worktree

- the mech framework never needs root: no one-time setup, no fix that asks for it
- a disk size is not enforced by a timer that scans
- a cap rhachet cannot enforce is refused at `rhx init`, with the note that support is intended
- every quantity in a mech declaration names its unit, the cron and sock limits included
- disk size outranks disk rate

## .landed

| what | where |
|---|---|
| no root | `[i001]`; F25; q24 |
| a unit on every quantity | `[i004]`; `g001`, `g007`; the sock and cron catalogs; the demos |
| the enforcer of a disk size | F81; q31 |
| the disk rate | F82; q32 |
