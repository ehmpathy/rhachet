---
disputes: mech-external-contracts/i003/nitpick.1-14 and mech-test-intent/i003/nitpick.7
rework: clean
revoke: two-way
confidence: 70%
verdict: null
---
# F545: a unit has its proof through its caller, and no new suite is owed for each

- **the fork:** fourteen nitpicks of external-contracts ask for a test file beside a communicator or a transformer that is run only through its caller, and one of test-intent asks that a docker pull be guarded.
  (a) write a suite for each; (b) leave them, since each is run by the suites and the journeys that call it
- **taken:** (b). no blocker asks for them, and a new suite of fifteen is new work. each unit is run by an integration suite or an acceptance journey of its caller, and a fault of it is red there
- reachable: no. a fault of the unit is red in the suite of its caller
- rational: no. each new file costs a run, and adds no case that a caller does not have
- relevant: no. the rule names a unit with no proof at all, and these have one
- baseless: no. checked `setCgroupEnded` (run by `genSampleMechKeeperBox` and the gate suites), `getAllOfStdin` (the sock `--what @stdin` journey), and `getAllBinPathsOf` (`getOneMechGatePath`)
- reckless: no. a suite can be added at any time
- orphaned: no. none, each unit has a caller that runs it
- **confidence:** 70%. low, since the rule is by grain, and a grain is what it says
- **where:** `src/infra`, `src/domain.operations`, and the docker suite of `.agent/repo=.this/role=any/skills`
- **verdict:** null
