# domain.term: core

term.chosen   = core
term.kind     = noun
term.boundary = mech.budget.iron
term.status   = DECLARED
term.synonyms.forbidden:
- millicore
- vcpu
- thread

## .what

**the unit of `iron.cpu.rate`: one cpu core kept busy.** written `'CORE n'`, an `IsoQuant` word; a
fraction is allowed (`'CORE 0.5'`). rhachet declares `CORE` as a custom unit of its own family, since
iso-quant ships only iso-standard units. rhachet converts it to the kernel's form at the cgroup:
`'CORE 2'` → `cpu.max = 200000 100000`. a core times a duration is cpu time:
`'CORE 2' × 'PT30S'` = 60s of `time.cpu`.

## .refs

- `term=mech.budget.iron.rate._.choice._.md`
- `.dream/v2026_12_10.reseed.iso-quant.md`

## .reason

- `term=mech.budget.iron.core._.choice.reason.md`
