# i022 — every quantity names its unit

## .statement

every quantity in a mech declaration names its unit, in the build and in every `mech.yml`: a duration
is iso 8601, and every other quantity is `IsoQuant` words. a bare number is never a quantity. what
`rhx roles mech` prints names a unit on each figure too, in a short form a person reads (`cpu 418 s`,
`3 strikes in 1h`).

## .baseline

- the duration in a cron's `source`: `cron://PT1H`
- a budget's `iron.cpu.rate: 'CORE 2'`, `proc.width: 'TASK 2'`, `time.wall: 'PT90S'`
- a keeper's `iron.ram.size: 'GiB 1'`, `proc.depth: 'TASK 256'`

## .boundary cases

- a bare number (`iron.ram.size: 268435456`, `proc.width: 4`): refused where authored, with the same
  value in words as the fix
- a short form (`cron://1h`): refused, with `cron://PT1H` as the fix
- a unit of another family (`iron.ram.size: 'CORE 2'`): refused, both families named
- the same amount in another unit (`'KiB 262144'` for `'MiB 256'`): the same value
- a count: it has a unit too, the noun it counts (`TASK`, `EVENT`)
- a flag inside a sock's `source` (`--limit 100`): out of scope; it is a command, typed as a human types it
- a field that is no quantity (`invoke`, `source`, `filter`, `reason`): out of scope

## .break paths

- a new key added with its unit in its name (`wall_ms`, `bytes`) · a reader that guesses a unit · two
  forms for one duration · a figure printed bare in a report

## .demo

`case=10` · `case=13` · `case=15`
