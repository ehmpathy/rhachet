---
disputes: ergo-contract-snapshots/i002/nitpick.2, ergo-contract-snapshots/i002/nitpick.4
rework: clean
revoke: two-way
confidence: 70%
verdict: null
---
# F500: a small caster is pinned by the text of its caller

- **the fork:** some thirty casters and notice readers in `mech/report`, `mech/budget`, `mech/address`, `mech/quarantine`, `mech/keepers` and `mech/notices` have no test file of their own. a reviewer wants one each.
  (a) a case list per file; (b) leave each to the suite that snaps the text it is a part of, and give one of its own where a branch is met by none
- **taken:** (b). the one branch that no suite met, a quarantine whose marker waits in ram, has its case now: `getAllMechNotices.integration.test.ts` [case6]
- reachable: yes. a caster may change with no test named after it
- rational: no. each makes a part of a readout that is snapped whole, by the integration suite of its verb or its notice, so a changed word turns that red
- relevant: no. the grain rule asks that a caster be proven. it is, by the text a person reads
- baseless: no. checked the suites of `roles mech cost`, `statistics`, `ledger`, `quarantine`, `keepers`, and the two notice suites, whose snapshots have those parts
- reckless: no. a case list is a few lines at any time
- orphaned: no. none, no branch named by the reviewer is left unmet
- **confidence:** 70%. low, since not each file was traced to its own snapshot line, and a case list would name the culprit sooner
- **where:** `src/domain.operations/mech/`
- **verdict:** null
