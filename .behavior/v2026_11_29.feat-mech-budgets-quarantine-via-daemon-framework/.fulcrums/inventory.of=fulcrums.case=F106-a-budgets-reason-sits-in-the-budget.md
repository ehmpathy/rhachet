# F106 — a budget's reason sits in the budget

- **fork**: an entry's top-level `reason` says why its budget is above the default. a keep's `source.reason` says why
  it stays up. two keys of one name, and the first says not what it is about. (a) keep both; (b) `budget.reason`;
  (c) no reason for a raised budget at all
- **taken**: (b). each reason sits in what it explains: `source.reason`, `budget.reason`,
  `allow.scheduler.reason`

  ```ts
  budget: {
    time: {
      wall: 'PT90S',
    },
    reason: 'the slowest run last week took 71.9s',
  },
  ```

- **what follows**: `RoleTrigg` has six keys, never seven. a mod changes `budget` alone. a skill's entry takes the same
  form
- **why not (c)**: a raised budget with no figure behind it is how a budget creeps
- **rework**: clean — each sample with a raised budget, `RoleTrigg`, `[i015]`, `g001`, `g007`
- **confidence**: 90%
- **where**: as in the rework line
- **verdict**: ruled 2026-12-29 (S129, S136)
