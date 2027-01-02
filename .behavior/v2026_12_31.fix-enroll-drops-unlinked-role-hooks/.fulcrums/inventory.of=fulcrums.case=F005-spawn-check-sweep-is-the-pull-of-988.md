---
rework: clean
revoke: two-way
---
# F005 · the spawn check that reads a sweep as a leak is the pull 988 to mend

- disputes: repo-rules/i001/blocker.2
- the fork: apply `isHookOfRepoSweep` in `getAllHooksOfUnenrolledRoles` in this pull, or leave the spawn check for #988
- taken: leave it. the director ruled it: #988 mends the spawn check for the sweep, and if it is out before this pull, take main; if not, ship without it. the integration credential excuse of the same blocker is repaired apart (the integration test ran for real, see the taken of blocker.2)
- reachable: yes. a resume with only the sweep and no `.this` link is refused at the spawn check today
- rational: yes. a repo with a budget hook and no `.this` link meets it
- relevant: no. the wish scopes this pull to the drop; the spawn check is the other pull's own file and test (`[t1]` of `getAllHooksOfUnenrolledRoles.test.ts` pins the refusal). the two pulls touch the same test, so a second edit here would meet #988 as a conflict
- rework: clean, one predicate call and one test flip, in #988
- revoke: two-way
- confidence: 85%
- orphaned: no. `.cascades/CR001-spawn-check-reads-the-sweep-as-a-leak.md`
- verdict: null
