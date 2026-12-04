# F25 — the decomposition and layer asks that name no shipped harm wait for a refactor of their own

**the fork:** (a) in this pr: a spawn handle that owns its listeners, a pure slot verdict, one flow probe at the edge, a mechanism facade for the vault, one re-run builder, the awaits-approval code moved to `domain.objects/` · (b) leave the shape as it stands, proven by its tests.

**taken:** (b).

**why:**
- each ask is graded `better` by its own reviewer; none names a shipped harm
- the commander's direction for this round: do not repair a nitpick or a decomposition ask that names no harm
- the listener hand-off (r11 hazard.2) holds today: no `await` sits between the unbind and the bind, and the spawn-fault cases (case14, the transformer for the post-spawn fault) prove the paths
- each move ripples through the op, the vault, and their tests; done here, it would reopen the review surface for no change in behavior

**rework:** clean — each is a pure move with the tests unchanged.

**confidence 70%:** a reviewer may hold the hand-off timing a latent hazard worth a fix now.

**where:** `invokeAwsSsoLogin.ts` · `invokeAwsSsoLogin/genAwsSsoLoginWatched.ts` · `vaultAdapterAwsConfig.ts` · `session/isKeyrackUnlockAwaitsApproval.ts`.
