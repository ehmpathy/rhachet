# S137 — a duration longer than a day counts from the first day of the week

## .said

2026-12-29, on a plan to refuse each `cron://` duration longer than a day:

> doesn't iso duration allow us to say this though? and wouldn't we be able to clamp durations longer than a day from the
> 0th index day of the week?

## .settled

- `cron://` takes durations longer than a day: `P1W`, `P2D`
- they count from the start of a week

## .landed

| what | where |
|---|---|
| the one fixed start, and what stays refused | F102; the cron catalog |
