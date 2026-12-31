# F22 — the sso cli suite runs at the integration tier, since it drives a mock aws cli

**the fork:** (a) keep `keyrack.vault.awsIamSso.acceptance.test.ts` at the acceptance tier ·
(b) name it `.integration.test.ts`.

**taken:** (b).

**why:**
- every case puts a fake `aws` on PATH. `rule.forbid.acceptance.mocks` forbids a mock in an
  acceptance test, and the real portal call is a playtest, not a gate (F14)
- the cases still run the built binary as a subprocess, so the contract is still what they exercise,
  and the 47 snapshots still render the human-facing trees
- the file was renamed with its snapshot; the line counts differ because this behavior added cases
  20–32 and pinned every env to one flow

**rework:** clean — a rename back is one `mvsafe`.

**confidence 70%:** a reviewer may hold that a contract owes an acceptance file regardless of how it reaches aws.

**where:** `blackbox/cli/keyrack.vault.awsIamSso.integration.test.ts` (+ `.snap`).
