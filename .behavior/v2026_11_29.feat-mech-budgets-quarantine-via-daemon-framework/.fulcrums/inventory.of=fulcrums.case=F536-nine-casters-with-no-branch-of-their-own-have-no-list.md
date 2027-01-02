---
disputes: mech-external-contracts/i002/nitpick.2
rework: clean
revoke: two-way
confidence: 70%
verdict: null
---
# F536: nine small casters have no case list of their own

- **the fork:** a reviewer names sixteen casters of `mech/quarantine`, `mech/keepers` and `mech/notices`, and wants a unit test for each.
  (a) sixteen lists; (b) a list for each that has a branch a list would pin better, and the readouts for the rest
- **taken:** (b), as F500 and F510 do for their peers. seven have a list now: `asMechReachText`, `asMechQuarantineReasonChecked`, `asCloneOfReach`, `asMechKeeperEngineText`, `asMechKeeperOutsideText`, `asMechKeeperShutText`, `asMechNoticeWhoseOfSkill`
- **the nine left:** `asMechInvokerText`, `asMechQuarantineSnoozeNodes`, `asMechKeeperCallsNode`, `asKeptOfContainer`, `asMechSockPairAbout`, `asMechSockPairText`, `asMechSockPrintedNodes`, `asMechCureLines`, `asMechQuarantineReadout`
- reachable: yes. none of the nine has a test named after it
- rational: no. seven are one expression each. the two with more to them, `asMechCureLines` and `asMechQuarantineReadout`, are snapped whole: the cures in `isMechCureCall.integration.test.ts` and `hooks.dispatch.gates.integration.test.ts`, the readout in `invokeRolesMechQuarantine.integration.test.ts`
- relevant: no. the grain rule asks that a caster be proven, and each is, by the text a person reads
- baseless: no. read the source of all sixteen, and searched the snapshots for the words of the cures, the snooze, and what was printed
- reckless: no. a list is a few lines at any time
- orphaned: no. none, no text of the nine is left for a later pull
- **confidence:** 70%. a list would name the culprit sooner than a readout does
- **where:** `src/domain.operations/mech/{quarantine,keepers,notices}/`
- **verdict:** null
