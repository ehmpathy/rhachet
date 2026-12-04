# F6 — the name of the one shared operation

**the fork:** `loginAwsSsoOnce` (#500) · `invokeAwsSsoLogin` · `setAwsSsoSession`.

**taken:** `invokeAwsSsoLogin`. it is an imperative command over an external cli, which the
get-set-gen rule exempts; `invoke*` is the verb this repo already uses for such commands
(`invokeKeyrack`). `loginAwsSsoOnce` reads as "at most once", a guarantee it does not make — the
cross-user recovery calls it twice. `setAwsSsoSession` overclaims: the op does not verify the
session; its callers do.

**rework:** clean — a rename.

**confidence 70%:** a reviewer may prefer a sanctioned verb.

**where:** `src/domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin.ts`.
