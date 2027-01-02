# domain.term: width

term.chosen   = width
term.kind     = noun
term.boundary = mech.budget.proc
term.status   = DECLARED
term.synonyms.forbidden:
- live
- slots
- runs
- peers
- copies
- lanes
- seats
- instances
- workers

## .what

**how many process trees of a mech stand side by side at once, counted by their root tasks.** a
skill, hook, cron, or sock invocation has one root: the process its call starts. a keeper's invocation has one too. width is the
skill's: no trigg sets it. each trigg counts by itself, whoever the invoker: calls, each hook event, each cron, each sock.

```yaml
proc:
  width: 'TASK 2'
```

under `budget.sum` it sums over every mech of the role, on every trigg. a start past it is refused; the kind decides
the rest.

## .refs

- `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/1.vision.domain.subdomain=budget.key.md`

## .reason

- `term=mech.budget.proc.width._.choice.reason.md`
