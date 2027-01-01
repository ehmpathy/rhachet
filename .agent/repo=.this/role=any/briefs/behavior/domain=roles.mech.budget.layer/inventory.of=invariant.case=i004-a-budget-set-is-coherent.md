# i004 — a budget set is coherent

## .statement

no incoherent value ever reaches an invocation. a value is coherent when:

- **it names its unit.** a duration is iso 8601, every other quantity is `IsoQuant` words, and a bare number is never a
  quantity. any unit of the key's family is the same value (`'GiB 2'` = `'MiB 2048'`)
- **its key is real, and sits where its sense is true.** a `time.*` key totals one invocation, so never on `budget.sum`;
  `proc.depth` counts under one root, so never there either; `proc.width` is the skill's, so never on a trigg, nor on the repo's limit of a trigg, which takes no `sum` or `per.default` either; an empty
  cell of the `iron` grid takes no value; no key sets the strike count or its window
- **it fits its whole**, within one file: `budget.per.default` and each named mech ≤ `budget.per.maximum` ≤ `budget.sum`
- **it names a mech that exists.** a mod for a trigg no role wrote is not applied

a value that is not is ignored where it is found, and named with its fix; the rest of the set still binds (`[i003]`). a
package's build fails on it, so it is never released. it never blocks an init, an enroll, or a boot.

## .baseline

- `iron.ram.size` is `'MiB 512'` by default, `'GiB 2'` on `git.repo.test` and as the maximum, `'GiB 4'` on `budget.sum`:
  each part fits its whole, compared across units
- a repo's mod names `rhx git.repo.bundel`: not applied; the triggs that exist are named, once per turn, at the stop

## .boundary cases

- a named key above the default, within the maximum, with a measured `reason`: coherent
- a value above its own file's maximum: a package's build fails; elsewhere it is lowered to the maximum, and named
- a key with no layer in front (`budget.time.wall`): the maximum. the same key under `per.maximum` as well: the lower binds, and it is named (F295)
- a unit of another family (`iron.ram.size: 'CORE 2'`), or a short form (`cron://1h`): the fix names the right form
- a count has a unit too, the noun it counts: `TASK`, `EVENT`
- a word that is no key (`iron.cores`, `proc.width.max`): ignored, and the fix names the key that is near it, or lists those that may
  stand there
- what `rhx roles mech` prints has a unit on each figure, in a short form a person reads: `cpu 418 s`
- a flag inside a sock's `source` (`--limit 100`) is part of a command, not a quantity

## .break paths

- a reader that guesses a unit · a size compared without conversion · a typo that silently budgets naught · a budget
  edited after init, read unchecked · a new key with its unit in its name (`wall_ms`)

## .demo

`case=8` · `case=10` · `case=12` [t3] · `case=13` · `case=14` [t0]
