---
rework: clean
revoke: two-way
---
# F422: a trigg that calls another package's skill needs a limit from its own role

- **fork**: a trigg whose `invoke` names another `--repo` can't be checked for its skill's budget at this build. let it pass, or
  ask for one here
- **taken**: ask for one here: the trigg's own `budget`, or the role's `budget.per`. whether that skill exists is not judged
- **weighed**: to let it pass would ship a trigg that no one can say has a limit, and the build is the one place a budget is
  demanded
- **its limit**: the author writes a limit that the other package may have too; the lower one binds, so naught breaks
- **confidence**: 75%. `[g008]` leaves the skill unjudged and is silent on the budget
- **where**: `findRolesWithMechManifestFaults`; `[g008]`
- **verdict**: null
