# F27 — the three items carried open from i007 name no shipped harm, so they ride as disputes, not repairs

**the fork:** (a) in this pr: a SIGINT case mid-wait, a cross-flow rejoin case, an acceptance-tier sso suite, a committed transcript of a real `aws sso login` · (b) hold each on its extant fulcrum, with the evidence each already cites.

**taken:** (b).

**why, per item:**
- **ctrl-c mid-wait, cross-flow rejoin** — F24. the record is compare-and-delete keyed on `{pid, startedAt}`, so an interrupted run leaves a record whose poller either lives (the next run joins it, case20 and case26) or is dead (the next run clears it, case31). no state the human cannot recover from by a re-run. the reviewer's own text grades it *"plausible"* and names no harm
- **joiner's bound starts at its own join** — deliberate: a human who joins sees a fresh 10m wait, and the poller's own expiry still ends the wait with the named timeout fix, now proven at the contract tier (case34)
- **acceptance tier** — F22. the suite drives a mock `aws` on PATH, which `rule.forbid.acceptance.mocks` forbids at that tier; it runs as integration against the built binary, every case through the cli contract, with snapshots (48)
- **real `aws` capture** — F14. the real portal call is a byhand playtest by the wisher's ruling; a committed transcript would hold an account's start url and a live-looking code
- each item is graded with no named harm by the lane that raised it; the commander's direction for this round: repair only a concern whose shipped harm can be named

**rework:** clean — each is a test added later, with no change to the product.

**confidence 75%:** a reviewer may weigh the absent acceptance tier as a coverage gap regardless of harm.

**where:** `blackbox/cli/keyrack.vault.awsIamSso.integration.test.ts` · `daoAwsSsoLoginInflight` · F14 · F22 · F24.
