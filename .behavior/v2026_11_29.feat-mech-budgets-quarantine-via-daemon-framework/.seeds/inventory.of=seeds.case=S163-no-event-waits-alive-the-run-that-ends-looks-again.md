# S163 — no event waits alive; the run that ends looks again

## .said

2026-12-30, on F185, "an event waits up to 10 minutes for room":

> 10min is a good guess, that sounds reasonable. how much iron burns while it waits?

> and can we simply have a useAfter hook where after the skill that the first batch invoked fires, we check again if it
> needs to fire again? that way, no waiter burns iron, its just chains of checks

## .settled

- an event that finds no room leaves no process behind. as a run ends, it looks for events that want its place, and has them served
- ten minutes stays, as the time after which a stop tells of an event that still waits

## .landed

- F301, which overturns F185 and F288 and amends F226, F278, F282, F284, F292, F293
- `[i005]`, `[i011]`, `[i018]`; usecase 10; matrix 2; the sock catalog
- the blueprint's contracts 8, 12, 13, 16, 18, 19, 20 and codepaths a and d
