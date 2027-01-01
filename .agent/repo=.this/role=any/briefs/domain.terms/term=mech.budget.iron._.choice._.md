# domain.term: iron

term.chosen   = iron
term.kind     = noun
term.boundary = mech.budget
term.status   = DECLARED
term.synonyms.forbidden:
- pute
- comp
- host
- calc
- chip

## .what

**the group of budget keys that limit the hardware an invocation uses.** each `iron.*` key is read at one
instant. the group is a grid of resource × measure: `iron.{cpu, ram, disk}.{size, rate}`. `size` is
how much of the resource an invocation may occupy at once; `rate` is how fast it may use it
(`term=mech.budget.iron.size`, `term=mech.budget.iron.rate`). an invocation past a size is struck; an invocation past
a rate is spread (`term=mech.budget.spread`).

| resource | `size` | `rate` |
|---|---|---|
| `cpu` | — (no kernel control) | `'CORE 2'`: cores kept busy at once, `cpu.max` |
| `ram` | `'MiB 256'`: resident memory, `memory.max` | — (no kernel control) |
| `disk` | `'GiB 5'`: bytes in the mech's dir | `'MiB/s 50'`: written per second |

every value carries its unit as `IsoQuant` words (`'CORE 2'`); `CORE` is rhachet's own unit
(`term=mech.budget.iron.core`).

one of three peer groups of a budget:

- `time.{wall, cpu}` — totals over an invocation, as `IsoDuration`; per invocation only, never under `budget.sum`; for a keeper it
  totals the invocation alone and ends with it
- `iron.{cpu, ram, disk}.{size, rate}` — hardware limits; any layer, any kind; for a keeper, the invocation and its kept
  process together
- `proc.{width, depth}` — the shape of the process trees, in tasks; any layer, any kind
  (`term=mech.budget.proc`)

```ts
budget: {
  time: {
    wall: 'PT90S',
    cpu: 'PT40S',
  },
  iron: {
    cpu: {
      rate: 'CORE 2',
    },
    ram: {
      size: 'GiB 2',
    },
  },
},
```

## .refs

- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.budget/define.mech-yml-layers.md` (each key, its unit, and what is past it)
- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.skills/catalog.of=mech.kind=skill.md`
- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.skills.keepers/define.keeper.md`
- `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/1.vision.domain.subdomain=budget.key.md`
  (the key walk; subdomain `roles.mech.budget.key.iron`)

## .reason

- `term=mech.budget.iron._.choice.reason.md`
