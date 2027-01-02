---
disputes: arch-opport-decomposition/i002/nitpick.9, arch-opport-decomposition/i002/nitpick.12, arch-opport-decomposition/i002/nitpick.13, arch-opport-decomposition/i002/nitpick.14, arch-opport-decomposition/i002/nitpick.16, arch-opport-decomposition/i002/nitpick.17
rework: clean
revoke: two-way
confidence: 85%
verdict: null
---
# F447: a part with one caller stays with it

- **the fork:** six orchestrators could each give a part of their body a file or a name of its own, for some later user. do it now, or once there is one?
- **taken:** once there is one
- reachable: yes. each is as long as the concern says
- rational: no. no second user is there for any of the six parts, and none is planned
- relevant: no. `rule.prefer.decomposable-architecture` itself says wet over dry: wait for 3 usages before an extract. no line of the wish or the criteria breaks
- baseless: no. each was read, with who calls it:
  - 9 `getOneMechCureAnswer`: its words come from `asMechCureLines`, `asMechInvocationToldText`, and `asOutcomeUntold` already. one place renders such a denial
  - 12 `delMechKeeperBoxesOfGone`: one init calls it. each step has its title, and its io is in `setMechKeeperBoxEmptiedWithinLock`, `getAllKeptOfBoxes`, and `setMechKeeperBoxOpenWithinLock`. the decider is three lines
  - 13 `execMechKeeperRelay`: `getMadeOrWhyNot` and `withinEngineWait` are functions of their own already. a cron's wake has a gate, which starts this very relay, so it would reuse no half of it
  - 14 `execMechNotices`: `asPartOf`, `getOneTurnAccount`, `asToldOnce`, and `asFailedText` are apart already. the write of a file is `put`, a few lines
  - 16 `invokeRolesMechQuarantine`: each verb gives its work to an operation with its own file and tests. what is left is flags to nodes, and no one but that verb would have it
  - 17 `execDockerRelay`: `asContainerCreateInBox` and `asContainersNamed` are apart already. the two handlers share one server and its names, and docker is the one engine that has a proxy
- orphaned: no. none, since a part is taken out by whoever needs it second
- **weighed:** the three of this round whose function had a second concern in it are split now: nitpicks 8, 10, and 11
- **confidence:** 85%. how long is too long is a matter of taste
- **where:** the six files above
- **verdict:** null
