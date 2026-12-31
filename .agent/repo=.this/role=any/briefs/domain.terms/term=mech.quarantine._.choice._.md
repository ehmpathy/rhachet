# domain.term: quarantine

term.chosen   = quarantine
term.kind     = noun          # and the verb: to quarantine a skill
term.boundary = mech
term.status   = DECLARED
term.synonyms.forbidden:
- block
- disable
- pause
- ban
- blacklist

## .what

**the system that stops a skill's next invocations, on one trigg, in one worktree, until someone lifts the stop.** each such stop is an
**order** (`term=mech.quarantine.order`). a skill under one is **quarantined**: each call of it is refused before its first line.

- an invocation already under way as an order lands ends in its own time, under its budget
- in the cli, and in plain words to a person, "a quarantine" stands for one order: `rhx roles mech quarantine get`
- told apart from a ban: a ban is written in a repo's own file and stands as policy; a quarantine follows from what a skill did

## .refs

- `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/constraints/inventory.of=invariant._.md`

## .reason

- `term=mech.quarantine._.choice.reason.md`
