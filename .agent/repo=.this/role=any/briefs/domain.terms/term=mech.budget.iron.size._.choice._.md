# domain.term: size

term.chosen   = size
term.kind     = noun
term.boundary = mech.budget.iron
term.status   = DECLARED
term.synonyms.forbidden:
- max
- limit
- quota
- stock

## .what

**how much of a resource an invocation may occupy at once.** a value in a size unit (`'MiB 256'`,
`'GiB 5'`). the peer of `rate` in the `iron` grid. past a size the invocation has no room, so it is
**struck**: cancelled and marked (`term=mech.budget.strike`). a rate spreads.

- `iron.ram.size` — resident memory, `memory.max`
- `iron.disk.size` — bytes in the mech's dir
- `iron.cpu.size` — empty: no kernel control

## .refs

- `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/1.vision.domain.subdomain=budget.key.md`
- `term=mech.budget.iron._.choice._.md`

## .reason

- `term=mech.budget.iron.size._.choice.reason.md`
