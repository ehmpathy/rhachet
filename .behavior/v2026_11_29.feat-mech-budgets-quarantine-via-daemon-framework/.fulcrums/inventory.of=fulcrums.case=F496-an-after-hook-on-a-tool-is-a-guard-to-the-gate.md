---
disputes: ergo-contract-snapshots/i002/blocker.1
rework: clean
revoke: two-way
confidence: 90%
verdict: null
---
# F496: an after-hook on a tool is a guard to the gate

- **the fork:** `getOneHookOfInvoker` tells the gate `guard` for each `onTool` rule, one with `when: after` too. a reviewer says an after-hook is no guard, so a keeper called from one loses its box.
  (a) read `when`, and hand an after-hook over as `plain`; (b) go by the event alone
- **taken:** (b). claude runs an `after` rule of ours under `PreToolUse`, and its exit 2 denies the call there. so it can deny, which is what makes a hook a guard
- reachable: no. the reviewer's case is "the dispatcher gives an after-hook `--plain`, and the inner gate does not". the dispatcher gives `--plain` by the claude event alone, so both gates say guard of the same rule
- rational: no. a rule with `when: after` is told at each init as one that runs off its moment, by `asHooksOffTheirMomentLines`, so whoever writes one knows that it runs before
- relevant: no. contract 8 parts a hook that can deny from one that can't, and this one can
- baseless: no. checked `bin/hooks.dispatch/gates.sh` line 95 (`[[ "$__rhx_dispatch_event" == PreToolUse ]] || flags+=(--plain)`), `src/domain.operations/brains/dispatch/constants.ts` line 8 (`filter.when: 'after'` lands under `PreToolUse`), and `getOneHookOfInvoker.ts`
- reckless: no. to part the two is one condition in one file
- orphaned: no. none, the two gates agree, and no one is owed a change
- **confidence:** 90%. both gates were read. low by the day claude's own after event gets wired, and then both gates move at once
- **where:** `src/domain.operations/mech/invocation/getOneHookOfInvoker.ts`, `bin/hooks.dispatch/gates.sh`
- **verdict:** null
