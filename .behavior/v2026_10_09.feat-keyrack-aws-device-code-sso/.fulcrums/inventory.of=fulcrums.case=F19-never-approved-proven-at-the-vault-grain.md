# F19 — a never-approved code is proven at the vault grain, not through `keyrack unlock`

**the fork:** (a) a blackbox case that runs `keyrack unlock` at a tty until the live bound passes ·
(b) a prod knob (an env var) that shortens the bound so (a) runs in seconds · (c) the vault unit case
that feeds a `timedout` login whose output holds a device code, with a caller re-run, and snaps the
tree the human reads.

**taken:** (c), beside the op case that proves the bound kills the poller.

**why:**
- the live bound is ten minutes (F4). (a) adds ten minutes to every ci run
- (b) puts a test seam in prod code: a knob any caller could set to cut a human's approval window
- (c) covers what the reviewer named as uncovered — a code in the output, a caller re-run, and the
  flow from the vault adapter. the tree is snapped: `no one approved device code WXYZ-ABCD in time`,
  `fix: <the caller's re-run>, then approve the fresh code`
- the contract-tier render of a not-yet-approved code is snapped already, for the no-reader path
  (case20, case27, case31, case32)

**rework:** clean — a cli case can be added later if a bound override is ever wanted for another reason.

**confidence 75%:** a reviewer may hold that only a cli run proves the tree reaches stderr.

**where:** `vaultAdapterAwsConfig.test.ts` [case3][t2.3] · `invokeAwsSsoLogin.integration.test.ts` case6.
