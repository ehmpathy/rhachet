---
disputes: arch-hazards-maintenance/i004/nitpick.3, arch-hazards-maintenance/i004/nitpick.4, mech-test-intent/i001/blocker.12
rework: clean
revoke: two-way
confidence: 90%
verdict: null
---
# F472: a boot takes any fault of one role, and names it

- **the fork:** two catches on the way to a boot take any `Error`, a defect of ours too. rethrow what isn't a constraint, or go on without that role?
- **taken:** go on, and name it. a dispute of both
- reachable: yes. each takes any `Error`
- rational: no. the harm claimed is a defect that no one sees. neither hides one: what `getOneRoleBootOrSkipped` took is in the record of the boot, and is told with its class. what `getAllRoleBootSpecsReadable` left out is read again by that same render, which names it
- relevant: no. a rethrow is what `[i020]` forbids: no fault ever blocks an init, an enroll, or a brain's boot
- baseless: no. both docblocks were read, and say so. as for the class that was lost: an `Error` is handed on whole, with its metadata. only a throw of a value that is no error at all is turned into one
- orphaned: no. none, since no work is left behind
- **confidence:** 90%
- **where:** `getAllRoleBootSpecsReadable.ts`, `getOneRoleBootOrSkipped.ts`
- **verdict:** null
