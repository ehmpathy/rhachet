# S2 — the real sso portal call is a playtest, not a gate

## .said

> the real sso portal call is a playtest, not a gate: the feature is proven by the 115 blackbox cases that need no key. dispute repo-rules blocker.3 and ergo-friction-hazards blocker.3 with that evidence, and take the realcli acceptance suite out of the gate, so no keyrack key is needed.

## .settled

- no per-PR gate calls a real aws sso portal. the real-cli check of the device-code prompt is a
  byhand playtest, run against a portal a human can approve on (F14)
- the gate needs no keyrack key: the start url and region leave the test manifest
- the residual is named, not hidden: a future aws cli that rewords its prompt is not caught
  before merge. it reaches the user as the cli's raw words under a warn line — the vision's
  seam-3 fallback — until a playtest catches it and the scrape is updated

## .landed

- `.fulcrums/inventory.of=fulcrums.case=F14-real-portal-call-is-a-playtest.md`
- `refs/playtest.real-aws-cli-device-code.md`
- repo-rules blocker.3 and ergo-friction-hazards blocker.3 — re-disposed `disputed`, against F14
