---
disputes: arch-opport-decomposition/i002/nitpick.22
rework: clean
revoke: two-way
confidence: 90%
verdict: null
---
# F449: `nested` is explained by domain-objects alone

- **the fork:** say on `RoleSkill` that `nested` makes its `budget` a `MechBudget`, or leave that to the package whose word it is?
- **taken:** leave it
- reachable: yes. no doc on `RoleSkill` says so
- rational: no. `nested` has one sense, in every entity that has one, and the concern itself says "that is fine"
- relevant: no. what a reader needs to know of the null is on the field
- baseless: no. `src/domain.objects/RoleSkill.ts` was read: `budget` says "null = the role's default, then the repo's", and the header says "one with no value is null, never absent"
- orphaned: no. none, since no work is left behind
- **confidence:** 90%
- **where:** `src/domain.objects/RoleSkill.ts`
- **verdict:** null
