---
rework: clean
revoke: two-way
---
# F014 · the race of the manifest writers is older than this pull

- disputes: arch-hazards-behavior/i002/nitpick.4
- the fork: take a mutex on the manifest path in the drop, or leave the writers as they are
- taken: leave them. the hook sync writes the manifest whole with no lock, so a lock in the drop alone closes no race; it needs one lock in every writer
- reachable: yes. a hook sync between the read and the write of the drop
- rational: no. an enroll and a hook sync in one instant is rare, and the next enroll drops again
- relevant: no. this pull adds a writer of the same kind as the extant ones, and adds no new class of race
- rework: clean, one mutex in each writer
- revoke: two-way
- confidence: 75%
- orphaned: no. `.cascades/CR002-manifest-writers-take-no-lock-on-the-manifest.md`
- verdict: null
