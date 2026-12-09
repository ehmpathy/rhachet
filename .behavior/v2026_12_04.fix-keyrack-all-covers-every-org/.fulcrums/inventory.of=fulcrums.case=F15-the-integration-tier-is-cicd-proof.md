# F15 — the integration tier is cicd's proof, and the aws.params adapter is untouched

- **the fork**: the local integration tier cannot start, since four test keys are absent or locked
  and a human sets them. a reviewer reads this as a credential excuse, and asks for a local run or a
  new real `aws.params` integration test
- **taken**: cicd is the proof for the tier. PR #923 passed it at `0c39cba4`, and cicd runs it again
  on each push. the `aws.params` adapter is not in this diff; its real integration test,
  `vaultAdapterAwsParams.integration.test.ts`, is extant and runs in that tier. the acceptance
  snapshot moved only because an `@all` entry now answers the org demand. no new external call is
  added, so no new external contract needs a new integration test
- **rework**: clean — a human sets the four keys, and the tier runs locally with no code change
- **confidence**: 65% — a reviewer who reads "zero credential excuses" strictly has a point; the
  keys are foreman-only, so the driver has no lever
- **where**: `.behavior/v2026_12_04.fix-keyrack-all-covers-every-org/5.3.verification.yield.md`
- **verdict**: —
