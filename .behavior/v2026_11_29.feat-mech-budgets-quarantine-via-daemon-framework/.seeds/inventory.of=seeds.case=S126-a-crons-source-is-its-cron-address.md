# S126 — a cron's source is its cron address, with a duration only to start

## .said

2026-12-29, on whether a cron's source should be `rhx get cron://PT1H --output echo`:

> yeah, why wouldn't we? we can start with a cron://IsoDuration support only to start with. and why wouldn't it get a
> tick on stdin? and can you show the stdout it would expose?

> yes.

## .settled

- a cron's `source` is `rhx get cron://<IsoDuration> --output echo`
- a calendar schedule is not in this behavior
- each run gets its tick on stdin

## .landed

| what | where |
|---|---|
| the address and its output | F102 |
