# F3 — a live reader's bound passes on a device code that still lives

## .the fork

a live reader (a tty) waits in-process up to `AWS_SSO_LOGIN_TIMEOUT_MS`. when that bound passes,
`invokeAwsSsoDeviceLogin` returns `timedout`, and the device record stays: a re-run may still redeem
its code. the callers then throw `createSsoTimeoutError` with `output: ''`, whose tree says *"the sso
login was not approved in time; its code has expired"* and *"re-run, then approve the fresh code"*.
for the device flow that is not always true: the code in the record may live, and a re-run shows it
again, not a fresh one. the poller fed the same error the aws cli's text, so it named the expired
code; the device flow drops that name.

- **(a) keep `timedout` and the timeout error** as this pr ships it
- **(b) in `vaultAdapterAwsConfig`, render a device `timedout` like `detached`:** the ask, the
  `then, at HH:MM ZONE, approved or not` line, the re-run, and the `KEYRACK_UNLOCK_AWAITS_APPROVAL`
  halt. the wizard (`loginAwsSsoOrThrow`) keeps the timeout error, since its re-run is `keyrack set`
- **(c) a device-flow timeout tree** that names the code in the record and whether it still lives

## .taken

(c). the device op returns its `userCode` beside `lastGoodAt`; both callers pass them to
`createSsoTimeoutError`, whose tree then says *"no one approved device code X in time"*, *"the code
stays good until HH:MM ZONE"*, and *"fix: approve code X before then, then re-run"*.

- under (a) the tree was false on a live code: it said *"expired"* and *"approve the fresh code"*,
  where a re-run shows the same code. the ergonomist review graded it a blocker (r9.b5)
- (c) moves no caller-read contract: the error class, the exit code, and the halt code stay as they
  were. only the words change, and now they are true
- (b) stays open: it would move a caller-read contract, since the halt code tells a caller to re-run
  one key that awaits an approval. that is a shepherd call, not a review fix

## .rework

clean. to (b): one condition in `vaultAdapterAwsConfig` and its tests. to (a): revert the branch in
`asSsoTimeoutCauseLines`. no record, dao, or oidc call moves.

## .confidence

80%. a shepherd who wants a caller to treat a live-code timeout as a re-run, not a failure, would
favor (b).

## .where

`invokeAwsSsoDeviceLogin` (the `timedout` return) · `vaultAdapterAwsConfig.awaitSsoLoginApproval` ·
`withSsoTimeout.asSsoTimeoutTreestruct`.

## .verdict

ruled (c), by the shepherd, proven by `vaultAdapterAwsConfig.test.ts` [t2.4]. (b) closed: the class,
the exit and the halt code stay, and the words are true now.
