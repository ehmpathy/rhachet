# domain.term.choice.reason: iron

## .etymology

`iron`, from "big iron" and "bare iron": the trade's word for the physical machine. the group limits
what an invocation takes of that machine — cpu, ram, and disk. four letters, so the
three groups align: `time`, `iron`, `proc`.

the rejected names:

| word | why not |
|---|---|
| `pute` | an opaque clip of compute; and the group it named mixed a total (`pute.cpu`) with live limits (`pute.cores`, `pute.ram`), so the group said naught of the grain |
| `comp` | reads as compare, component, compose, compile, or compensation |
| `host` | collides with a clone's host and the host os; a budget limits an invocation, not a box |
| `calc` | ram is no calculation |
| `chip` | ambiguous: a cpu chip, a ram chip, a chip of a budget; and no room for a disk or net limit |

`iron` wins for intuition — a reader guesses hardware — and for room to grow: disk and net limits fit
under it as peers of cpu and ram.

`time.cpu` moved out with it: cpu ms is a total over an invocation, the same grain as `time.wall`, so it
joins `time`. no `term=mech.budget.time` cluster exists; `time` is plain english and the group is
named here.

## .disputes

### dispute: `chip` — raised 2026-12-10 — status: RESOLVED (iron)

- raised.by  = the wisher
- claim      = `chip` reads as hardware and is short
- counter    = `chip` is ambiguous (which chip?), and names a part, so a disk limit would not fit
- resolution = the wisher ruled `chip` ambiguous; `iron` is more intuitive and has room to grow
  (2026-12-10). `chip` is a forbidden synonym

### dispute: `iron law` — raised 2026-12-10 — status: RESOLVED (iron)

- raised.by  = the wisher
- claim      = "iron law" means unbreakable, so `iron.ram` may read as the one hard limit among soft ones
- counter    = every budget key is a hard limit; no key is soft. the group name names hardware, not
  strength
- resolution = the wisher chose `iron`, hardware resources (2026-12-10)

## .evidence

enumerate before you name. the members the word must cover, and the neighbours it must exclude:

| key | grain | enforcer | under `iron`? |
|---|---|---|---|
| `cpu.rate` | instant | kernel `cpu.max` | yes |
| `ram.size` | instant | kernel `memory.max` | yes |
| `disk.size` | instant | a counter on each write (F81) | yes — the wisher wants space limited |
| `disk.rate` | instant | the same counter, writes only (F82) | yes |
| `time.cpu` | total | timer | no — a total; it joins `time` |
| `time.wall` | total | timer | no — `time` |
| `width`, `depth` | instant | kernel `pids.max`, a count of the tasks in an invocation's node | no — counts of tasks, not hardware; `proc`. `iron.task.size` was weighed and refused on this ground |

`iron` covers every hardware limit and excludes the totals and the counts. the disk limits the wisher
wants confirm the room to grow that `chip` lacked.

## .the grid

`iron` was first a flat list (`cores`, `ram`, `disk`). the wisher asked why cpu had no size and rate
like the others (S103); the list then became a grid, `resource × {size, rate}`, so a new resource
or a new kernel control fills a cell, never coins a key name. `cores` became `cpu.rate` in `CORE`,
since a core count reads at once where ms of cpu per second of wall (the kernel's unit) does not.
two cells stay empty on purpose: `cpu.size` (a `cpuset` pin, not delegated to the user manager) and
`ram.rate` (no cgroup file limits how fast memory is claimed).

the key walk: `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/1.vision.domain.subdomain=budget.key.md`.
