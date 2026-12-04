# F18 — the post-spawn poller fault is proven at the transformer grain, not by an op case

**the fork:** (a) an op integration case that drives the child to emit `error` after it spawned ·
(b) extract the fault → error cast into `asAwsSsoLoginPollerFaultError`, prove it with a unit case
and a snapshot of the hint, and leave the op's three-line wire to its type and its read.

**taken:** (b).

**why:**
- node emits `error` on a live `ChildProcess` only for a fault on the parent's side — a failed
  `kill`, a failed `send`, an abort signal. a stub `aws` process cannot raise it from its own side,
  and the op exposes no signal to abort; to drive it would need a mock of `spawn`, which
  `rule.forbid.integration.mocks` forbids
- the parts a human meets are all in the cast: the class (`MalfunctionError`), the reason, the
  output, and the hint. those are pinned and snapped
- the slot is freed before the throw by code order (`del` precedes the `if (exit.fault)`), the
  same order case14 proves for the pre-pid spawn fault

**rework:** clean — an op case can be added later without a change to the cast.

**confidence 80%:** a reviewer may hold that only an op case proves the listener is bound.

**where:** `src/domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin/asAwsSsoLoginPollerFaultError.ts`
(+ `.test.ts`) · `invokeAwsSsoLogin.ts` (the `error` listener and the throw).
