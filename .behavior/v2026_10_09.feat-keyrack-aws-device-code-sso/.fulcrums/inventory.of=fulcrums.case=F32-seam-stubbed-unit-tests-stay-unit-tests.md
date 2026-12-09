# F32 — the unit tests that stub the login seam stay unit tests

**the fork:** (a) strip the `jest.mock` seams from `loginAwsSsoOrThrow.test.ts`, `setupAwsSsoWithGuide.test.ts`, `setupAwsSsoProfile.test.ts`, `setupAwsSsoProfile.interactive.test.ts`, `vaultAdapterAwsConfig.test.ts`, and move their real-fs setup to the integration tier, in this pr · (b) keep them as they are and let the integration suites carry the real boundary.

**taken:** (b).

**why:** each of these files predates this behavior and already stubbed these seams; this pr edits their cases, not their shape. the real boundary they stub is proven end to end at the integration tier, with no stub of keyrack's own code: `invokeAwsSsoLogin.integration.test.ts` (real spawn, real fs, real in-flight dir), `vaultAdapterAwsConfig.integration.test.ts`, and `blackbox/cli/keyrack.vault.awsIamSso.integration.test.ts` (the built cli, 164 cases). the one stand-in there is the `aws` executable, which F14 and F22 settle: the real sso portal needs a human, so it is a byhand playtest. no user and no on-call engineer meets a defect a seam stub hides that those suites do not catch — no shipped harm can be named, so the conversion is a refactor that wants its own pr.

**rework:** clean — test files only; no prod code depends on their shape.

**confidence 75%:** a reviewer may weigh the mock policy a debt worth a pay-down while these files are open.

**where:** the five unit files above; answers 5.3 i001 r009 mech-test-scope-purity blocker.2–6 and nitpick.1–4.
