---
rework: clean
revoke: two-way
---

# F414: the notices get three seconds, and an event goes on without them

- **the fork**: how long may a stop or a boot wait to learn what rhachet has to tell
- **taken**: three seconds, the wait that the dispatcher gives each program of ours. past it they are killed, naught is counted as told, and the event ends as its hooks said, with one line that says no one knows what there was to tell. it goes to the person at a stop, and to the brain at a boot
- **what fits in it**: a notice waits on systemd for 1.5 seconds, `hookUnitWait`, and on no lock. a systemd that is silent is told as that, beside all the others
- **weighed**: a longer wait is felt at every stop of a box that is slow. none at all would let a hung systemd stop each clone there
- **its limit**: at a boot where a hook answers in json that line is not told, since claude reads the json alone. the first stop looks again
- **confidence**: 85%. the least sure is a loaded box, where a cold start alone may take that long. it says so now, and may say so often
- **where**: `bin/hooks.dispatch/tell.sh`, `__rhx_dispatch_aid_wait` in `bin/hooks.dispatch/gates.sh`, `getAllMechNoticesOfBox.ts`, `setMechQuarantineOrdersUnwritten.ts`
- **verdict**: null
