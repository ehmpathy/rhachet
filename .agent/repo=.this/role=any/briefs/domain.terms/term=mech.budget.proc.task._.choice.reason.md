# domain.term.choice.reason: task

## .etymology

the kernel's own word for what it schedules: `/proc/<pid>/task/` lists a process's threads, and
cgroup v2 counts tasks against `pids.max`. upper case (`TASK`), as `CORE` is.

| word | why not |
|---|---|
| `PROC` | leaves threads out, and a node mech starts ~10 before its first line of work |
| `PID` | an identifier; a count needs a noun for what is counted |
| `FORK` | the act that makes a process; the key counts what lives |
| `ROOT`, `CALL`, `SLOT` | a second unit for `width` alone; a root is a task too, and one unit for both keys lets a reader compare and multiply them |

## .evidence

one unit serves both keys because the key already says which tasks: `width: 'TASK 2'`,
`depth: 'TASK 64'`. it reads "2 tasks wide, 64 tasks deep", and 2 × 64 is the most tasks the mech
may have alive.
