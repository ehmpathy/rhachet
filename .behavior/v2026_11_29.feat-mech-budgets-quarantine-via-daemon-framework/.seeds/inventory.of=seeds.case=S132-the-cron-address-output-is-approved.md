# S132 — the output of a `cron://` address, and the durations it takes

## .said

2026-12-29, on the sample output of `rhx get cron://PT1H`, with and without `--output echo`, and on ticks that fall
on whole multiples of the duration in utc:

> i like this; can we say every 20min, 3hrs easily?

## .settled

- both outputs, as shown: the tick as json with `--output echo`; the last tick, the next, and what it wakes without
- ticks fall on whole multiples of the duration, in utc
- every 20 minutes is `cron://PT20M`; every 3 hours is `cron://PT3H`

## .landed

| what | where |
|---|---|
| both outputs, and which durations stay on the same times each day | F102 |
| the samples | the cron catalog, and every cron sample of the vision |
