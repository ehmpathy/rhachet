# S104 — proc is width by depth, in tasks

## .said

2026-12-27, in order:

> what are the units on this? proc: pids: 64 live: 1

> i think its unclear to me what those are actually right now

> iron.task.size is wrong. task size is not iron related

> runs is wrong, so what are better alternatives

> and tasks is per width? maybe width and depth

> depth always means per run obviously

> isnt width = 4 root tasks ? or 4 root processes ?

> per given that its processes and threads

> no task.{width,depth} and both in units of tasks with = 2 tasks, depth = 64 per task. isnt that
> exactly what we're trying to say?

> so why not proc: { width, depth } with units of TASK $N ? proc seems more unix native no ?

> yes, proc it is

## .settled

- `proc.{pids, live}` become `proc.{width, depth}`, both in the `TASK` unit
- `width` counts root tasks side by side; `depth` counts the tasks under each root, processes and
  threads alike
- `depth` is per root in every layer, never a sum
- `proc` over `task`, as the more unix-native name

## .landed

| what | where |
|---|---|
| the keys, the unit, the walk | `1.vision.domain.subdomain=budget.key.md`; `1.vision.yield.md` |
| the constraints | `g001`, `g005`, `i004`, `i005` |
| the fork | F83 |
| the terms | `term=mech.budget.proc`, with `width`, `depth`, `task` |
| the snippets | the demos; the skill, keep, and sock briefs |
