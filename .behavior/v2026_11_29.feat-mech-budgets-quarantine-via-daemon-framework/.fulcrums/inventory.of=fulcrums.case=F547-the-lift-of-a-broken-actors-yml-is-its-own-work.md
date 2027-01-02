---
disputes: repo-rules/i004/blocker.1
rework: clean
revoke: two-way
confidence: 95%
verdict: null
---
# F547: the lift of a broken actors.yml's refusal is work of its own

- **the fork:** a fault in `.agent/actors.yml` refuses `rhx init` and `rhx enroll`, on main and here alike. (a) lift it in this change; (b) keep it for now, and lift it in a change of its own
- **taken:** (b), as the sponsor of this work ruled once it was put to them
- reachable: yes. a typo in that file, and both exit 2
- rational: yes. it is written by hand
- relevant: no. the refusal is main's, this change neither made it nor made it wider, and the sponsor set it outside this work
- baseless: no. checked F274, and that main's `init.actors-yml.acceptance.test.ts` pins the same refusal; what this change adds is that each clone is told of the fault at its stop, with the cure
- reckless: no. it can be lifted at any time, and the file's own fix is one edit
- orphaned: no. `.cascades/CL014-a-broken-actors-yml-refuses-an-init-and-an-enroll.md`
- **confidence:** 95%. the sponsor ruled on it in so many words
- **where:** `.agent/actors.yml`, usecase 9 of the criteria, contract 5 of the blueprint
- **verdict:** null
