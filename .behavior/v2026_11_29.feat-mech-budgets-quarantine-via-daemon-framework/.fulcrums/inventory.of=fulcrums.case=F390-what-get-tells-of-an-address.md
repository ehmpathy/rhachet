---
rework: clean
revoke: two-way
---

# F390: what `rhx get`, `skills get`, and `triggs get` tell

- **the fork:** `rhx get <address>` tells what runs at an address, by what is declared, or by what is on record?
- **taken:** by both, over 7 days. each entry of a manifest comes with how it went last, and one that ran and has no entry now is listed too. a skill always has a line for `call`. it takes a skill's bare name as well. hooks are read from the manifest of the clone that asks, or the repo's own; crons and socks say who carries them: this worktree, none, or not known. `triggs hooks`, `triggs crons`, and `triggs socks` are one operation.
- **weighed:** the manifest alone can't tell of a hook that was removed and struck an hour ago, which is when one asks. the record alone can't tell of one that has not run yet.
- **confidence:** 91%
- **where:** `invokeGet`, `invokeRolesTriggs`, `invokeRolesSkills`; `getAllRoleTriggsOfRepo`, `getAllMechEntriesSeen`
- **verdict:** null
