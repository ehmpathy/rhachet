# i009 — a budget set is coherent

## .statement

a budget set that reaches a run is coherent:

- each entry names a mech that some enrolled role declares; no budget is kept for a mech that does
  not exist
- each key keeps one sense and one unit family in every layer; each value names its unit
  (`[i022]`), and any unit of the key's family is the same value (`'GiB 2'` = `'MiB 2048'`)
- each key sits only where its sense is true: a `time.*` key, a total over a run's life, only on
  a single run, never on a sum at one instant (`budget.sum`); on a keeper it totals the run alone, and ends with it;
  `proc.depth`, a count under one root, never on `budget.sum`; an `iron.*` key, in any layer; `proc.width` is the
  skill's, so it sits on a skill or a layer above it, never on an entry (`[i011]`)
- each key has an enforcer: an empty cell of the `iron` grid (`iron.cpu.size`, `iron.ram.rate`)
  takes no value
- each part fits its whole, within one file, key by key where both are set: `budget.per.default` and each
  named mech ≤ `budget.per.maximum` ≤ `budget.sum`
- no key sets the strike count or the strike window: three strikes in one window of one hour, or three ticks of the
  cron where longer (`[i003]`)

an incoherent set never reaches a run.

## .baseline

- `iron.ram.size` reads memory resident in `budget.per.default` (`'MiB 512'`), in `git.repo.test`'s own
  budget (`'GiB 2'`), in `budget.per.maximum` (`'GiB 2'`), and in `budget.sum` (`'GiB 4'`); each part fits its whole, compared across
  units, so it is accepted
- `budget.sum` sets `time.wall: 'PT1M'`: refused, with the key named as a total over a run
- a repo's mod sets a budget for the cron entry that invokes `rhx git.repo.bundel`: not applied; no role wrote such an
  entry, and the entries that invoke `digest.tick` and `git.repo.bundle` are named
- the same mod in the stop of a seat: named once per turn, until it is fixed; `rhx init` exits 0

## .boundary cases

- a named key above `budget.per.default`, within the maximum, with a measured `reason`: accepted
- a named key equal to `budget.per.maximum`: accepted
- a named key, or a default, above its own file's maximum: refused, with the key and both values named
- a maximum above its own file's `budget.sum`: refused the same way
- a role with no maximum: its parts compare to its `budget.sum`; with neither, only the repo's limits apply,
  where the repo's file exists, and lower a value, never refuse it (`[i008]`)
- a `proc.width` on an entry of any kind, or in a mod: refused where authored, with the fix to set it on the skill
- `pute` in any layer: refused, with the fix `time.cpu` or `iron.*` (S102)
- a cron or sock: priced per run, each run one execution
- `proc.births` in any layer: refused, with the fix `proc.depth` (F22)
- `proc.pids` or `proc.live` in any layer: refused, with the fix `proc.depth` or `proc.width` (F83)
- `budget.sum` sets `proc.depth`: refused, with the fix `budget.per.maximum.proc.depth` (F96)
- a `proc.*` value that is no whole number of tasks (`'TASK 1.5'`): refused
- `iron.cores` or a flat `iron.ram` in any layer: refused, with the fix `iron.cpu.rate` or
  `iron.ram.size` (F79)
- a value with no unit (`iron.ram.size: 512`), or a unit of another family
  (`iron.ram.size: 'CORE 2'`): refused, with both families named
- a value in an empty cell (`iron.ram.rate`): refused, with the cell named as one no kernel
  control backs
- a `breach` key in any layer: refused where authored, with the fix to drop it, since no key sets the strike count or
  window
- a role removed whose entry a mod still names: the mod is not applied; `rhx init` exits 0, and the stop names the mod
  as the file to fix
- a mod that names an entry of a role the repo does not enroll: not applied the same way
- the role's own declared budgets: rendered from its build, never subject to the check for a named entry

## .break paths

- a key that reads a duration in one layer and a rate in another · a bare number read in a guessed
  unit · a size compared to its whole without conversion (`'MiB 512'` read as above `'GiB 4'`) ·
  a budget edited after init,
  read by a run unchecked · a typo that
  silently budgets naught · a sum of live runs' cpu so far read as a budget at one instant

## .demo

`case=8` · `case=10` · `case=12` [t3] · `case=14` [t0]
