---
rework: clean
revoke: two-way
---
# F004 · the enroll acceptance suite drives the stub brain-cli

- disputes: repo-rules/i001/blocker.1
- the fork: reclassify `enroll.unlinked-role-hooks.acceptance.test.ts` as an integration test, or drive a real claude for it
- taken: keep it in the acceptance tier, on the stub brain-cli (`setupStubBrainPath`). the subject is what the enroll writes to the repo actor files and what it prints before the brain opens; the brain is never reached. every enroll acceptance suite of this repo that checks files before the spawn uses the same stub
- reachable: yes. a stub that lies about the brain could hide a real spawn defect
- rational: no. the drop runs and ends before the spawn; the stub is the door the enroll closes behind itself. the extant enroll acceptance suites are the same shape (`setupStubBrainPath` in each), and the real-brain tier (`*.realbrain.*`) already proves the spawn
- relevant: no. the rule forbids a fake for the external contract under test. the contract under test is the enroll cli and the files it writes, which the test drives for real; the brain-cli is not the subject
- rework: clean, a rename of one file
- revoke: two-way
- confidence: 75%. low since the rule names the stub outright
- orphaned: none, the suite stays where its peers are
- verdict: null
