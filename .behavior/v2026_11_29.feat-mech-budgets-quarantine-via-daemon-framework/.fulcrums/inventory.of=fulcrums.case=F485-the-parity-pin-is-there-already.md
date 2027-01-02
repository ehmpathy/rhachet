---
disputes: ergo-acceptance-journey-coverage/i001/nitpick.8
rework: clean
revoke: two-way
confidence: 90%
verdict: null
---
# F485: the parity pin is there already

- **the fork:** a reviewer says the supplier-parity suite no longer compares any filtered `onBoot` hook with the supplier.
  (a) add a case; (b) the case is there, and the claim is stale
- **taken:** (b). `[case6] an onBoot hook keyed on PostCompact (F437)` places the hook by the supplier and by core, and asserts that the event and the timeout agree
- **the pin:** it also asserts the split on purpose: `supplier.matcher` is `PostCompact`, `rule.matcher` is `PostCompact|compact`. the day the supplier adds `compact`, that case goes red, which is what the reviewer asks for
- reachable: yes. a filtered `onBoot` hook exists, and a case should compare it
- rational: no. the case is in the suite
- relevant: no. the test the reviewer asks for is there
- baseless: no. checked `getOneHookDispatchRuleOfBrainHook.supplier-parity.integration.test.ts`: the docblock names `[case6]`, the given is at line 154, and the asserts are at lines 178, 179, 185, 186
- reckless: no. no file is changed
- orphaned: no. none, the pin is live
- **confidence:** 90%. a file read settles it
- **where:** `src/domain.operations/brains/dispatch/getOneHookDispatchRuleOfBrainHook.supplier-parity.integration.test.ts`
- **verdict:** null
