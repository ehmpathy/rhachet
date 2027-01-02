---
rework: clean
revoke: two-way
---
# F017 · one sweep test is the pull 988 to merge

- disputes: enroll-impl-arch-defects/i004/blocker.1, enroll-impl-arch-defects/i004/nitpick.1
- the fork: merge the sweep test of the drop and the sweep test of the spawn check into one predicate here, or ship the drop with the sweep test of `12b248db` and leave the check to pull 988
- taken: ship as is. the director ruled the check out of this pull: `isHookOfRepoSweep` from `12b248db` is the one sweep test, and whichever of the two pulls merges second adds no twin. a shared predicate here edits the check, which is the seat of pull 988. the reviewer names the same caveat
- reachable: yes. a tree with a budget-armed sweep and no `.this` link passes the drop and meets the refusal at spawn. acceptance case 3 pins it
- rational: yes, once; a known and named stopgap
- relevant: no. the check is another pull's, and CR001 carries the owed repair with the fix named
- rework: clean, one predicate when 988 lands
- revoke: two-way
- confidence: 85%
- orphaned: no. `.cascades/CR001-*.md`
- verdict: null
