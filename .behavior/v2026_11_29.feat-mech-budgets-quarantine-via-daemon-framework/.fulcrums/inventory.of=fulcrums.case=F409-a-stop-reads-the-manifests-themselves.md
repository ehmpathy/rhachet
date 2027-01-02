---
rework: clean
revoke: two-way
---

# F409: a stop reads each role's manifest itself, never the fault lines of the flat file

- **the fork**: where a stop reads the faults of this repo's `mech.yml` files from
- **taken**: from the files, at that stop
- **weighed**: the flat file has them already, and is quicker to read. but it is as old as the last init, so a fault that was mended would be told on, and a new one not at all
- **its limit**: each stop pays for that read. `mech upkeep` has what it cost
- **confidence**: 85%. the least sure is the cost in a repo with many roles
- **where**: `src/domain.operations/mech/notices/getAllMechNoticesOfFaults.ts`
- **verdict**: null
