# F295 — a budget key with no layer in front is the maximum

- **amended by F322**: a disk maximum is never a value by itself

- **fork**: a role's and a repo's budget write each value under `sum`, `per.default`, or `per.maximum`. the maximum is what most of them want. where may the short form stand, and what does it say?
  - (a) everywhere, as `per.maximum`
  - (b) only where layers are: a role's top-level `budget:`, the repo's file, and a repo's cap on a trigg (F296). on a skill and on an entry there are no layers, and a bare key is what it was
- **taken**: (b), as the wisher ruled it. the sense is one either way: the most one run may have

  ```yaml
  # .agent/budget.mech.yml
  budget:
    time:
      wall: 'PT90M'
  ```

  - the parser expands it as it reads, so `MechBudgetLayers` stays the full form, and all that reads it is as before. a message and `cost` name the layer `per.maximum`
  - `per.maximum` written out is still read. `per.default` and `sum` are always written out
  - one key both bare and under `per.maximum`, in one budget: the lower binds, and a fault, `lowered`, names it
  - a generated `mech.yml` has the bare form
- **the rung**: eliminate, of two words an author had to write
- **amends**: F20, F93, F96
- **rework**: clean · **revoke**: two-way
- **confidence**: 97% for the form, which is ruled; 90% for one key said twice
- **where**: vision, point 1; blueprint, contracts 1, 4, and 5; `[i004]`, `[g001]`; usecase 2
- **verdict**: ruled 2026-12-30; one key said twice is best-guessed
