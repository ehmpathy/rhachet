# i010 — live runs of a role and a repo stay within their caps

## .statement

at every instant, the sum over every live run and every kept process of a role's mechs stays within
that role's `budget.sum`, and the sum over every role of a repo stays within the repo's `budget.sum`. where no
`budget.sum` is written, no sum is capped. a
start past a shared `proc.width` is refused; a sum past `iron.ram.size` ends one run of the role;
each rate is capped at its `iron.*.rate`. whether each strikes: `[i002]`.

`proc.depth` never sums, so `budget.sum` takes none; `budget.per.maximum` caps each run. so the tasks of a
role never pass its summed width × its maximum depth.

## .baseline

twelve `director` runs live at `proc.width: 'TASK 12'`; the thirteenth is refused, unstruck. eight live
runs pass `iron.ram.size: 'GiB 4'` when a ninth grows; one run of the role ends, unstruck.

## .boundary cases

- a sum past its key for any instant: refused or capped at that instant, never a second later
- which run ends past `iron.ram.size`: the largest; the record names it (`g002` excludes the choice)
- a run that ends: its share of the sum clears at once; its share of `iron.disk.size` does not,
  since the bytes stay in its mech's dir
- two live runs that write to one mech's dir, or two mechs of one role: one shared count, so together
  they stay within the cap a lone run would have
- a kept process: it counts toward the role's and the repo's `budget.sum`, its ram and cpu included, as the run that
  left it does (F76)

## .break paths

- two starts that both see room under `proc.width` · a share that never clears after a run ends · a
  kept process whose share escapes its role's sum

## .demo

`case=11` [t4], [t5]
