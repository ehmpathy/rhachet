---
disputes: arch-opport-decomposition/i004/nitpick.2, arch-opport-decomposition/i004/nitpick.3, arch-opport-decomposition/i004/nitpick.5, arch-opport-decomposition/i004/nitpick.7, arch-opport-decomposition/i004/nitpick.8, arch-opport-decomposition/i004/nitpick.9, arch-opport-decomposition/i004/nitpick.10, arch-opport-decomposition/i004/nitpick.11, arch-opport-decomposition/i004/nitpick.12, arch-opport-decomposition/i004/nitpick.13, arch-opport-decomposition/i004/nitpick.15, arch-hazards-maintenance/i004/nitpick.6
rework: clean
revoke: two-way
confidence: 82%
verdict: null
---
# F469: a long body that reads in order stays whole

- **the fork:** a dozen functions could each be cut into more named parts. do it in this change, or as a second user of a part comes?
- **taken:** as one comes, as in F447 and F465. a dispute of each
- reachable: yes. each body is as long as the concern says
- rational: no. none of the parts has a second user, and none is planned
- relevant: no. no line of the wish or the criteria breaks. `rule.prefer.decomposable-architecture` says wet over dry, and to wait for 3 usages
- baseless: no. each was read:
  - 2 `getOneMechCureAnswer`: its steps each have an operation of their own, and the text it joins is four lines. "the shape works", it says
  - 3 `invokeRolesMechQuarantine`: one command, its four verbs, and what they share beside them
  - 5: those functions are of one test file, and wrap the words of `docker`'s own cli
  - 7 `getLinkedRolesWithHooks`, 8 `syncHooksForLinkedRoles`, 12 `syncRoleHooksIntoTarget`: orchestrators of main. this change took `syncHooksOfEnrolledActors`, `getOneRolePackage` and `getAllHooksForbidden` out of them
  - 9 `getAllHooksForbidden`: the compare has a comment over it, `each once`, and one user
  - 10 `asEnrolledActorsHookSyncLines`, 11 `syncHooksOfEnrolledActors`: "none of these are wrong", and each inner step of the second is a function with a name already
  - 13 `syncHookDispatchersIntoTarget`: its steps are in order, each under its comment, and two of them are functions of their own
  - 15 `performEnroll`: an orchestrator of main. what this change adds, the sync of units, is a function of its own
  - maintenance 6: the three flags are each named once, in one place, for one refusal
- orphaned: no. none, since a part is taken out by whoever needs it second
- **confidence:** 82%. `performEnroll` and `syncHooksForLinkedRoles` are long by any taste. a cut of either is a change of its own, and main has moved in both
- **where:** the files above
- **verdict:** null
