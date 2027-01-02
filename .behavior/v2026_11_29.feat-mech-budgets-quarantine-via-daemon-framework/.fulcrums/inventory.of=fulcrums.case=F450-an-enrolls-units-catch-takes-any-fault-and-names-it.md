---
disputes: arch-hazards-maintenance/i002/blocker.2, arch-hazards-maintenance/i002/nitpick.14
rework: clean
revoke: two-way
confidence: 85%
verdict: null
---
# F450: an enroll's catch around its crons and socks takes any fault, and names it

- **the fork:** `getAllLinesOfUnitsSynced` of `invokeEnroll.ts` catches any error. (a) allow a few, and throw the rest; (b) take all, and say each one
- **taken:** (b), a dispute
- reachable: yes. a flaw of ours in that sync lands in this catch
- rational: yes. a new path has flaws at times
- relevant: no. the harm named is a fault that no one sees, and each one is told on stderr as a `💥 MalfunctionError`, with its class, its own words, and its fix. to throw it instead would cost the enroll its exit code, or its brain, which `[i020]` forbids
- baseless: no. read in `getAllLinesOfUnitsSynced`, its docblock, `syncMechUnitsOfClone.ts` and `syncMechUnits.ts`, and in `rule.forbid.blocks-on-enrollment`. a flaw is thrown by both of those, up to this one catch, so no other place takes it
- reckless: no. the next `rhx init` does the same work, and says where it breaks
- orphaned: no. none, since no work is left behind: how the line reads was repaired under nitpick.13
- **of nitpick.14, the two syncs of one enroll:** both take the worktree's `units` lock, each plans anew from what is installed and who is live by then, and an exit's awaits its turn. the promise never rejects, by this same catch. what could be late is one line, of an enroll's sync that outlasts the whole session
- **confidence:** 85%. no test of ours has an enroll's sync end after its clone's exit; that part is by what the code says
- **where:** `src/contract/cli/invokeEnroll.ts`
- **verdict:** null
