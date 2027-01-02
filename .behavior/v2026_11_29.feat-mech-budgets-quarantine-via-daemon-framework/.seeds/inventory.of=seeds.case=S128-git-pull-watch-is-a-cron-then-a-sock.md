# S128 — `git.pull.watch` is a cron, then a sock

## .said

2026-12-29:

> and yeah, git.pull.watch gets replaced with a cron. eventually, with a sock. that's the benefit of our triggs, they
> eliminate the need for daemon keeps that would otherwise have to do it.

## .settled

- `git.pull.watch` becomes a cron, and later a sock. it is never a keep
- why triggs exist: a cron or a sock does the wait a daemon was kept alive for

## .landed

| what | where |
|---|---|
| the move, in two steps | owed: `case=7`, `case=10`, `case=14` |
