---
disputes: mech-external-contracts/i001/blocker.1, mech-external-contracts/i001/blocker.2, mech-external-contracts/i001/blocker.3
rework: clean
revoke: two-way
confidence: 80%
verdict: null
---
# F479: a real brain runs only on the named flag

- **the fork:** a reviewer asks for a real brain in each default run: an `ask` test that calls a live brain, and a brain-cli contract test that is always on.
  (a) add them; (b) keep the stub brain in a default run, and the real one behind `BRAIN_LIVE_SCOPE=all`
- **taken:** (b). `invokeAsk.integration.test.ts` drives a stub brain (`jest.fn().mockResolvedValue('mock response')`), as main's suite of that name does. the live block sits in `invokeAct.integration.test.ts` under `describeBrainLiveOnDemand`
- **why not (a):** `rule.require.live-brain-tests-run-on-a-named-flag` bars a default-run test that calls a live brain api, and names it a blocker. a live call spends a paid key and waits on a remote service
- reachable: yes. a default run skips the live suites, and runs the stub
- rational: no. a real brain in a run that ci makes costs cash and flakes, and the rule forbids it there
- relevant: no. the rule names the flag, and the run says it is gated: a todo line shows the flag, `BRAIN_LIVE_SCOPE=all`
- baseless: no. checked the rule file, `describeBrainLiveOnDemand.ts` (the todo line names the flag), the stub in the current and the main `invokeAsk.integration.test.ts`, and the live block at `invokeAct.integration.test.ts:304`
- reckless: no. to run the live suites is one flag, and no test is removed
- orphaned: no. none, the brain-cli hook contract (exit 2 is a deny) is proven by the suites that spawn the real cli on the named flag. the brief `a005` says, in its `.on break`, what is seen (a call that a cancelled guard should deny goes through), and names no enforcement
- **a repair that is no part of this fork:** the acceptance suite `roles.mech.day` used a stub brain, and was moved to the integration tier (blocker.3 of the invocation part, lane scope-purity), since an acceptance suite may not have a fake
- **the part of blocker.5 of scope-purity that is repaired:** the console spy in `invokeAsk.integration.test.ts` now has the `.mock` / `.why` / `.real` docblock. only the stub brain of that concern is refuted
- **also cited for the probe:** blocker.3 of external-contracts names `claude.auth.credit.probe.sh` too. that part is F488
- **a soft spot:** the stub `brainAsk` (line 41) has no `.mock` / `.why` / `.real` docblock of its own. only the console spy has one. the live-brain rule lists a stub brain as not gated, and `rule.forbid.integration.mocks` asks a documented exception for a mock in an integration suite. a docblock over `brainAsk` would close it
- **confidence:** 80%. the rule on the flag is plain, and main has the same stub. low by the undocumented stub
- **where:** `src/contract/cli/invokeAsk.integration.test.ts`, `src/contract/cli/invokeAct.integration.test.ts`, `src/.test/infra/describeBrainLiveOnDemand.ts`, the brief `a005`
- **verdict:** null
