# F17 — the seven extant blackbox scenes stay inline in this pr

**the fork:** (a) fold the repo scene of cases 13–19 into `genRepoWithSsoKey()` with inputs, in
this pr · (b) leave them inline here, and catch the extraction as a dream.

**taken:** (b).

**why:**
- cases 13–19 are on `main`; this pr only renamed their file. their scenes differ on purpose (one
  seeds an `sso-session` block and three profiles, one a lone profile, one a `bob` cache file), so
  one fixture needs several inputs to hold all seven
- all seven are snapped. a fold rewrites seven setups and re-verifies seven snapshots that hold
  none of this behavior's change, which is the diff noise `rule.require.review-test-changes` warns
  against
- the new cases this pr adds (20–26) already use the two extracted fixtures

**rework:** clean — the extraction touches one test file, no product code.

**confidence 70%:** the rule's 2+ threshold is met; the call is only about which pr pays for it.

**where:** `blackbox/cli/keyrack.vault.awsIamSso.integration.test.ts` cases 13–19 · the dream
`.dream/v2026_12_04.fix.fold-awsiamsso-blackbox-scenes-into-one-fixture.md`.
