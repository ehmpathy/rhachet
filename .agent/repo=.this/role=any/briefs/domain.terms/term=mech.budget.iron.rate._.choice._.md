# domain.term: rate

term.chosen   = rate
term.kind     = noun
term.boundary = mech.budget.iron
term.status   = DECLARED
term.synonyms.forbidden:
- speed
- throughput
- bandwidth
- quota

## .what

**how fast an invocation may use a resource.** the peer of `size` in the `iron` grid. past a rate the invocation is
**spread**, never struck: the same work, over more time (`term=mech.budget.spread`). a size strikes.

- `iron.cpu.rate` — cores kept busy at once (`'CORE 2'`), `cpu.max`
- `iron.disk.rate` — bytes written per second (`'MiB/s 50'`), paced by the write counter
- `iron.ram.rate` — empty: no kernel control

## .refs

- `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/1.vision.domain.subdomain=budget.key.md`
- `term=mech.budget.iron._.choice._.md`

## .reason

- `term=mech.budget.iron.rate._.choice.reason.md`
