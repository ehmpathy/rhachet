# domain.term.choice.reason: rate

## .etymology

the wisher named the pair: `iron: { disk: { size, rate } }` (S103). a rate is an amount per time;
for cpu the wisher picked cores as its unit over ms per second ("rate seems more intuitive for unit
in cores"): two cores busy is two core-seconds of work per second of wall.

| word | why not |
|---|---|
| `speed` | reads as an invocation that finishes sooner, the opposite of a limit |
| `throughput` | names i/o only; cpu has no throughput |
| `bandwidth` | names a network or bus; cpu and disk would read odd |
| `quota` | the kernel calls `cpu.max`'s first field a quota; a disk quota is a size, so it would blur the pair |

## .evidence

the members: `cpu.rate` (`cpu.max`), `disk.rate` (the write counter). the neighbour it must exclude: `size`.
every rate spreads an invocation, by delay; every size strikes it, by a cancel. `ram.rate` fits the sense
and stays empty for lack of a control.
