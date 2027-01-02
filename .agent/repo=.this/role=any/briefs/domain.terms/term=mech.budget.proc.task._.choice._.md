# domain.term: task

term.chosen   = task
term.kind     = noun
term.boundary = mech.budget.proc
term.status   = DECLARED
term.synonyms.forbidden:
- fork
- pid
- root
- slot

## .what

**the unit of `proc.width` and `proc.depth`: one process or one thread, as the kernel counts them.**
written `TASK` in an `IsoQuant` word: `'TASK 64'`. a whole number, never a fraction.

- in `width` each task counted is a root; in `depth`, any task under one root
- rhachet's own unit, as `CORE` is: iso-quant ships only iso-standard units

not a radio task, nor an async task: those are units of work, in their own boundaries.

## .refs

- `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/1.vision.domain.subdomain=budget.key.md`

## .reason

- `term=mech.budget.proc.task._.choice.reason.md`
