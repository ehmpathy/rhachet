---
disputes: ergo-acceptance-journey-coverage/i002/nitpick.10
rework: clean
revoke: two-way
confidence: 72%
verdict: null
---
# F510: the small casters of a quarantine's words are pinned by its readouts

- **the fork:** nine casters of the quarantine, notice and keeper texts have no case list. a reviewer wants one each.
  (a) nine lists; (b) a list where a branch is met by no suite, and the readouts for the rest
- **taken:** (b), as F500 does for its peers. `asMechReachText`, `asMechNoticeWhoseOfSkill`, `asCloneOfReach` and `asMechKeeperShutText` have a list now, since each has a branch for an absent part, or was in no snapshot
- reachable: yes. five casters have no test named after them
- rational: no. each is a part of a readout that is snapped whole: a clone as invoker in `asMechQuarantineRefusedText.test` and a person in `execMechInvocation.integration`, the cures in `isMechCureCall.integration`, a pair of a sock and its events in `execMechNotices.integration` [case3]
- relevant: no. the grain rule asks that a caster be proven, and it is, by the text a person reads
- baseless: no. checked those snapshot files
- reckless: no. a list is a few lines at any time
- orphaned: no. none, no text is left unproven
- **confidence:** 72%. low, since a case list would name the culprit sooner
- **where:** `src/domain.operations/mech/{quarantine,notices,keepers}/`
- **verdict:** null
