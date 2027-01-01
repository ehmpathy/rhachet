---
rework: clean
revoke: two-way
---
# F456: a dead relay's dir is swept by the next one

- **the fork:** a docker relay that is ended by a signal leaves its socket's dir in the runtime dir. (a) one fixed name per keeper, used again by the next; (b) a name of its own each time, and the next relay takes away those of the dead; (c) let it be till a reboot
- **taken:** (b)
- **weighed:** a keeper may have more than one invocation at once, and each has a relay with a box's slice and a list of its own. by (a) the second would take the socket of one at work, so it would need a lock, and a second name for when that is had: more parts than the sweep. and below the worktree's own runtime dir the path gets nearer to the 107 bytes a socket's may have. (c) is small, yet it only ever grows, and that is ram
- **how the dead are told:** the socket refuses a call (`ECONNREFUSED`), its dir is this person's own, and it is a minute old, so a relay that has bound and not yet listened is never taken for one. any other answer leaves it
- **limit:** a relay that died before its socket was there leaves an empty dir, which stays till a reboot: no word says whose it is
- **confidence:** 88%
- **where:** `src/domain.operations/mech/keepers/engines/docker/{delDockerRelayDirsOfDead,execDockerRelay}.ts`
- **verdict:** null
