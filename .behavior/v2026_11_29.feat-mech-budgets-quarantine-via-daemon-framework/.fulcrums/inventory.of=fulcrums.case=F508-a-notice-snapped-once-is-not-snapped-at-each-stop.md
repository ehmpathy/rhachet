---
disputes: ergo-acceptance-journey-coverage/i002/nitpick.7
rework: clean
revoke: two-way
confidence: 75%
verdict: null
---
# F508: a notice that is snapped once is not snapped again at each stop

- **the fork:** a reviewer wants a snapshot beside each `toContain` of the notices, keepers and lifts acceptance suites.
  (a) add some eight; (b) leave the text to the snapshots that have it
- **taken:** (b). these cases prove when a notice is told, to whom, and how often. what it says is snapped elsewhere
- reachable: yes. each of these outputs is asserted by a part of it alone
- rational: no. the same texts are snapped whole in `execMechNotices.integration` ([case1]: a boot with one by strikes and one by hand, a stop, a typo mid-turn), and in `invokeRolesMechReports.integration` (cost), and the keeper's ledger line is pinned whole in `asMechLedgerLine.test`, so a changed word turns one red
- relevant: no. the rule asks that each variant be snapped, and it is, once
- baseless: no. checked those snapshots, and that test
- reckless: no. a snapshot is one line at any time
- orphaned: no. none, no text is left unsnapped
- **confidence:** 75%. low, since the built cli could frame one of them in another way, and only a part would be seen
- **where:** `blackbox/cli/roles.mech.notices.acceptance.test.ts`, `blackbox/cli/roles.skills.keepers.acceptance.test.ts`, `blackbox/cli/roles.mech.lifts.acceptance.test.ts`
- **verdict:** null
