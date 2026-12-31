# domain.term.choice.reason: invoke

## .etymology

to invoke is to call on. a trigg does not do the work; it calls on a skill that does. one string reads as
the line a human types, so a declaration can be pasted into a terminal and tried.

## .disputes

### dispute: `command` — raised 2026-12-28 — status: RESOLVED (invoke)

- claim = hooks already say `command`
- counter = a `command` is any shell line. with one, rhachet cannot tell which skill runs, so it cannot
  tell whose budget applies
- resolution = `invoke`. an old hook's `command` still parses, and `rhx init` names each one to move

### dispute: `skill` and `args`, as two fields — raised 2026-12-28 — status: RESOLVED (one string)

- claim = two fields need no parse
- counter = no human writes a call that way, and the pair must be read together to know what runs
- resolution = one string: the skill, then its params

### dispute: with `rhx` in front, or without — raised 2026-12-29 — status: RESOLVED (with)

- claim = every invoke is an `rhx` call, so the word adds naught
- counter = a bare `git.pull.watch.server` reads as a bare name or a file. with `rhx`, a reader sees a call, and
  can run it
- resolution = `invoke: 'rhx git.pull.watch.server'`, on every trigg; one without it is refused where authored

## .see also

- fulcrums F48, F89 of `v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`
