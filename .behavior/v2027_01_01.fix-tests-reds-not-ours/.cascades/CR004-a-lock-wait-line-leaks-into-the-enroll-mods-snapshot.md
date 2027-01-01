---
from: self
repo: ehmpathy/rhachet
task: null
---
# a lock-wait line leaks into the snapshot of the enroll mods case5

🟡 this text will be public, and what is sent cannot be taken back. it names no private fact.

## what happened

integration shard 2 of the test workflow, on the push after stone 7.1, went red in `blackbox/cli/enroll.mods.integration.test.ts`, case5 `[t0]`, on one snapshot of the enroll stderr. the received text had one line more than the snapshot: the `ℹ another rhx process …; this one will wait for it` line, for the lock of `/TMP_REPO/.agent/repo=.mods`. the suite ran 50s on a loaded runner. the other snapshots of the file read green in the same job. the push touched no file that the test reads, and a re-run of the workflow was the cure the route tried.

## the layer that should have caught it

the test. case5 `[t0]` spawns `rhx enroll` while a process of its own fixture (a prior case, or a sweep) may still own the `.agent/repo=.mods` lock in the same temp repo. whether the wait line prints depends on a race the test does not own, so one snapshot reads two true outputs as one.

## a small idea, to be skepticized

- mask the wait line in the snapshot helper, as the suite already masks paths and serials, since it says little about the case
- or end each prior process of the fixture before the next case begins, so no lock is owned at `[t0]`
