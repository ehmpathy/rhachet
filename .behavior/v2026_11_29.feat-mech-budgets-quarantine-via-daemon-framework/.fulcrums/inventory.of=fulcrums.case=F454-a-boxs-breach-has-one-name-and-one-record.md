---
disputes: arch-hazards-behavior/i002/nitpick.1, arch-hazards-behavior/i002/nitpick.2, arch-hazards-behavior/i002/nitpick.5
rework: clean
revoke: two-way
confidence: 85%
verdict: null
---
# F454: a box's breach has one name, and one record

- **the fork:** a keeper's breach is named by its box's count of kills, or by the journal's time where that line is there. could one breach get two names, two records, or a wrong count? add a part against it, or leave it?
- **taken:** leave it, a dispute
- reachable: yes, for two names: a crash after the strike and before the box's line is saved, and a journal line that came too late for the first look and in time for the second
- rational: no. both must fall on one breach. the line is waited for half a second, and was there in 28 ms when probed; no case of it is known
- relevant: no, for the record and the count. the ledger gives a slug once, whatever its kind, and a `keeper-stop` has one. the `-` and `0` are of a box with no node yet: the node that this fill makes is read from zero, which is its own count
- baseless: no. read in `asMechKeeperBreaches.ts` and its tests ("what was read is not read again", "a node made anew is read from zero"), in `genMechKeeperBox.ts`, and in the ledger's dao, where `told.has(record.slug)` passes over a repeat
- reckless: no. the harm is one strike too many on a trigg that did breach, and a `del` lifts it
- orphaned: no. none, since no work is left behind; why zero is right is now said beside it
- **confidence:** 85%
- **where:** `src/domain.operations/mech/keepers/`, `src/access/daos/daoMechLedger/index.ts`
- **verdict:** null
