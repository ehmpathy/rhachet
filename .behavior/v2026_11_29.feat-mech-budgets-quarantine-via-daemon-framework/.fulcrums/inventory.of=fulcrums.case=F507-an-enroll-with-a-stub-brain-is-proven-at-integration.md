---
disputes: ergo-acceptance-journey-coverage/i002/blocker.11, ergo-acceptance-journey-coverage/i002/blocker.12
rework: clean
revoke: two-way
confidence: 75%
verdict: null
---
# F507: an enroll with a stub brain is proven at integration grain

- **the fork:** a reviewer wants `enroll.from-skill` back as an acceptance test, and one acceptance case for each new notice of `rhx enroll`.
  (a) add them; (b) leave the proof where it is
- **taken:** (b). the suite was renamed on a blocker of a peer lane in round i001: it has a stub brain, and an acceptance test may have none. a real one in a default run is barred by `rule.require.live-brain-tests-run-on-a-named-flag` (F479)
- reachable: yes. a person meets each of these outputs
- rational: no. `enroll.from-skill` runs the built `rhx` as a person does, in `blackbox/`, on each ci run: only its name says integration. each notice's text is snapped, by `asEnrollNoticeLines.test`, `invokeEnroll.integration` [case6], and `genCloneBootForEnroll.integration`, so a changed word turns one red
- relevant: no. the two rules pull apart here, and the one that bars a stub was settled first
- baseless: no. checked the three suites and their snapshots, the header of `enroll.from-skill.integration.test.ts`, and the i001 answer to scope-purity blocker.3
- reckless: no. a rename back is one move, and no proof is lost by either name
- orphaned: no. none, no notice is left with no snapshot
- **confidence:** 75%. low, since the notices of a full disk and of hooks that can't be read are never seen from the built cli
- **where:** `blackbox/cli/enroll.from-skill.integration.test.ts`, `src/domain.operations/enroll/asEnrollNoticeLines.ts`
- **verdict:** null
