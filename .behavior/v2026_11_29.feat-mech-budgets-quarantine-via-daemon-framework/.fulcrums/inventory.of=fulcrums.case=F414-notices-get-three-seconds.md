---
rework: clean
revoke: two-way
---

# F414: the notices get three seconds, and an event goes on without them

- **the fork**: how long may a stop or a boot wait to learn what rhachet has to tell
- **taken**: three seconds, the wait that the dispatcher gives each program of ours. past it they are killed, naught is counted as told, and the event ends as its hooks said
- **weighed**: a longer wait is felt at every stop of a box that is slow. none at all would let a hung systemd stop each clone there
- **its limit**: systemd itself may take ten seconds to refuse us, `unitWait`. on such a box no stop tells a notice, and no one says so
- **confidence**: 75%. the least sure is a loaded box, where a cold start alone may take that long
- **where**: `bin/hooks.dispatch/tell.sh`, `__rhx_dispatch_aid_wait` in `bin/hooks.dispatch/gates.sh`
- **verdict**: null
