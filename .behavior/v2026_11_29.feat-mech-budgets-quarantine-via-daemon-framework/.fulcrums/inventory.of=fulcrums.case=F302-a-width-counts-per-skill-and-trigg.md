# F302 — a width counts per skill and trigg

- **fork**: `proc.width` counted a skill's runs over every trigg and caller. so a loop of direct calls could keep an event from its place, and a burst of a hook could have a person's own call refused
  - (a) as it is, one count per skill
  - (b) one count per skill and trigg, the pair that strikes and quarantines have
- **taken**: (b), as ruled. direct calls are one lane, and each hook event, cron, and sock is another
  - a role's and the repo's `budget.sum` count every lane together, since they share one box
  - a role's or the repo's `per.maximum.proc.width` lowers each lane by itself, as any maximum does
  - a call from inside another skill is a call, so it is in that lane
- **the rung**: reuse. a run's file has its skill and its trigg already, and the places dir gains one level
- **what it costs**
  - a `proc.width: 'TASK 1'` is no lock on the skill: a call and a hook of it may run side by side. a skill that can't bear that takes a lock of its own
  - a skill of width 2 on three triggs may have six runs alive. its role's sum is what says how much that may be in all
- **amends**: F4, F133, F157, F195
- **rework**: clean · **revoke**: two-way
- **confidence**: 95%
- **where**: vision, the key table; blueprint, contracts 9, 19, 20, codepaths a and c; `[i005]`, `[i006]`, `[g001]`; usecases 5 and 8; matrix 2; `case=11`
- **verdict**: ruled 2026-12-30, (b)
