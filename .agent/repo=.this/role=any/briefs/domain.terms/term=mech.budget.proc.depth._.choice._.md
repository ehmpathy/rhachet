# domain.term: depth

term.chosen   = depth
term.kind     = noun
term.boundary = mech.budget.proc
term.status   = DECLARED
term.synonyms.forbidden:
- pids
- subs
- births

## .what

**how many tasks may live under one root at once, the root included.** it counts every process and
thread of the invocation's cgroup, a detached one included.

```yaml
proc:
  depth: 'TASK 64'
```

- per root, always: it sits in a mech's own budget, `budget.per.default`, and `budget.per.maximum`. `budget.sum`
  refuses it, since a depth never sums
- a count of tasks, never of generations: 60 children of one root and a chain 60 long both read 61
- the kernel refuses the fork past it (`pids.max`); the invocation is then cancelled and struck

## .refs

- `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/1.vision.domain.subdomain=budget.key.md`

## .reason

- `term=mech.budget.proc.depth._.choice.reason.md`
