# F21 — payload verbs reroute `console.log` to stderr, rather than inject an emit sink

**the fork:** (a) an `emit` sink in the context, threaded to the ~15 render sites in `aws.sso` ·
(b) `withConsoleLogOnStderr`, which swaps `console.log` for the span of one payload verb and restores it.

**taken:** (b).

**why:**
- one cli call runs per process, and the swap is scoped to the verb's own promise with a `finally`
- (a) threads a new context field through every vault adapter and every op that renders, a
  contract change across files this behavior never otherwise touches
- the payload stdout is proven pure by case22 (`get --unlock --value`) and case27 (`unlock --json`)

**rework:** clean — a sink can replace the swap one render site at a time.

**confidence 70%:** a reviewer may hold that a global swap is a hazard even when scoped.

**where:** `src/contract/cli/withConsoleLogOnStderr.ts` · `invokeKeyrack.ts` (two payload verbs).
