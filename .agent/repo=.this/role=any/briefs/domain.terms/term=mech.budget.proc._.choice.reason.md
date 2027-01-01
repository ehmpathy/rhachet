# domain.term.choice.reason: proc

## .etymology

`proc` is unix's own clip of process: `/proc`, `ps`, the process tree. the group limits the shape of
that tree. four letters, so the three groups align: `time`, `iron`, `proc`.

the group names the subject; the unit names what is counted. so the group is `proc` and the unit is
`TASK` (`term=mech.budget.proc.task`), and neither says the other's word.

the rejected names:

| word | why not |
|---|---|
| `task` | the unit's own word, so `task.width: 'TASK 2'` says it twice; and this repo has a radio task and an async task |
| `live` | an adjective; it says when, never what |
| `call` | a kept process is no call, and depth counts no calls |
| `iron.task` | a task is no hardware; `iron` limits what the box is made of |

## .disputes

### dispute: `task` — raised 2026-12-27 — status: RESOLVED (proc)

- raised.by  = the wisher
- claim      = the kernel counts processes and threads alike, and its word for both is task
- counter    = that fact is the unit's to say. `proc` is the more unix-native name for the subject
- resolution = the wisher chose `proc: { width, depth }`, each in `TASK` (2026-12-27)

## .evidence

enumerate before you name. the members the word must cover, and the neighbours it must exclude:

| member | under `proc`? |
|---|---|
| invocations of one skill, side by side | yes — `width` |
| invocations of one skill on one trigg, whoever the invoker | yes — `width` |
| invocations of every skill of a role, on every trigg | yes — `width`, under a `sum` |
| children, grandchildren, and threads of an invocation, and of a keeper's kept process | yes — `depth` |
| a detached child, still in the invocation's cgroup | yes — `depth` |
| cpu, ram, disk | no — `iron` |
| wall and cpu time | no — `time` |

the keys were `proc.{pids, live}` first. a reader could tell neither what each counted nor its unit
(F83).
