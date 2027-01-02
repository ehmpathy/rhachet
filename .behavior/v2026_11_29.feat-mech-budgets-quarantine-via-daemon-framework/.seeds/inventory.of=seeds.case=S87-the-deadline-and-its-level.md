# S87 — the deadline, and the level it lives at

## .said

so whats the fundamental solution for idleness? does that have to be its own primitive?

its basically a cursor stream with a debounce timer?

yeah so the director would still need to receive these ? or what ?

i guess, does this need to be a rhachet primitive? or does this need to be role=supervisor primitive

at what level is the deadline (good word) provisionable?

we think that the ExchangeCursor is indeed a rhachet level primitive. but am unsure about the deadline. (especially if it needs to live outside the clone of the cursor)

and update the visual to represent that

## .settled

the absence primitive is called a **deadline**. the ExchangeCursor is a rhachet primitive. the
director receives the deadline's facts in the same sink the cursor feeds. where the deadline lives,
and whether it is rhachet's or a role's, is open; the visual shows the best guess.

## .landed

| where | what |
|---|---|
| F61 | the deadline is a `quiet` threshold on the cursor, in the crew's process; death is an exit event an outside observer emits |
| `rule.forbid.mech.antipattern=deadline.selfhosted.md` | the hazard and its cure |
| the timeline view, use case 2 | redrawn: cursor, quiet threshold, gone event; no cron |
