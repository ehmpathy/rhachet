# F96 — `budget.sum` and `budget.per`, with no `mech` level

- **amended by F295**: `per.maximum` need not be written: a key with no layer in front is that
- **fork**: the names of the layers. (a) `budget.mech.all`, `budget.mech.per`; (b) `budget.sum`, `budget.per`
- **taken**: (b), proposed by the wisher (S116)
- **why `sum`**: it says how the number is read: every live run, added up. `all` could read as "applies to all"
- **why no `mech` level**: the file is `mech.yml`, so the level said it twice and parted it from naught
- **best-guessed within it**: `budget.sum` takes only keys that sum, so `proc.depth` leaves it. a depth is
  always per run, and `budget.per.maximum` now caps it; under `sum` it would be the one number there that is
  no sum. a value there is ignored, with `budget.per.maximum.proc.depth` named as the fix, and `rhx init` exits 0 (S154)
- **what each layer takes**

  | layer | keys |
  |---|---|
  | `budget.sum` | `iron.*`, `proc.width` |
  | `budget.per.default`, `budget.per.maximum` | every key |

- **rework**: clean — no code reads a mech budget yet
- **confidence**: 95% for the names; 90% for depth
- **where**: the yield, point 1; the key walk; `[i004]`, `[i005]`, `g001`; `case=10`–`case=12`
- **supersedes**: the names in F3, F17, F19, F20, F83, which keep those of their day
- **verdict**: the names ruled 2026-12-29 (S116); depth best-guessed
