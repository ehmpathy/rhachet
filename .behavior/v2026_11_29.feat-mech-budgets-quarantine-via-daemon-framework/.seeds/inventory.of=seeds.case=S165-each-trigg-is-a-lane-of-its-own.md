# S165 — each trigg is a lane of its own

## .said

2026-12-30, on "a steady stream of direct calls could keep an event from its slot":

> why would direct calls collide with event notifications? those are separate lanes of utilization

## .settled

- a skill's `proc.width` counts its runs per trigg, never over all of them: direct calls are one lane, and each hook event, cron, and sock is another. a strike and a quarantine are per skill and trigg already, so the lane is the same pair
- a role's and the repo's `budget.sum` still count every lane together, since the box is shared

## .landed

- F302, which amends F4, F133, F157, F195
- `[i005]`, `[i006]`, `[g001]`, contracts 9, 19, 20, `case=11`, usecase 5, matrix 2, the skill catalog, the terms `proc` and `width`. with S163, what an event may still wait for is a full sum alone, or its own lane
