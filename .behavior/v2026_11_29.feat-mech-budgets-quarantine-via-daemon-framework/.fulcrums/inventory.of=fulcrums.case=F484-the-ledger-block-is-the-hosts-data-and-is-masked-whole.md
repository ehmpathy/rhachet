---
disputes: ergo-contract-snapshots/i001/blocker.7, ergo-acceptance-journey-coverage/i001/nitpick.23
rework: clean
revoke: two-way
confidence: 65%
verdict: null
---
# F484: the ledger block is the host's data, and is masked whole

- **the fork:** `asSnapshotSafe` (in `invokeRhachetCliBinary.ts`) replaces the body of the `⚡ roles mech cost` block with one line, `__BY_THE_LEDGER_OF_THIS_BOX__`. the header stays. `rule.require.contract-snapshot-exhaustiveness` says to mask a volatile field and keep the structure live.
  (a) mask only the figures, so the lines stay in each snapshot; (b) mask the whole body where the suite does not own the ledger, and prove the shape where a suite does
- **taken:** (b). the block is read off the home ledger of whoever runs the test, so whole lines of it (which skills, which days) differ per box, not only the figures. a field mask cannot make that the same on two boxes
- **why not (a):** a mask of figures would leave lines that still differ per box, and a snapshot would go red on a box with another ledger
- reachable: yes. the placeholder is in 29 entries of five snapshot files: `roles.mods`, `roles.cost`, `roles.boot.budget`, `run.dispatch`, `init.same-slug-roles`
- rational: yes. the block is in many snapshots
- relevant: no. the rule asks for the output a test controls. this block is the host's own data, and the header proves that it was told
- baseless: no. checked `invokeRhachetCliBinary.ts` lines 157 to 163, a count of the placeholder in `blackbox/cli/__snapshots__`, and the suites that own a ledger and snap the shape: `roles.mech.reports.acceptance` (via `asMechReportFigureless`), `roles.mech.journey.acceptance`, `roles.mech.walks.acceptance`, and `genTestRepoOfMechs.asPlain`
- reckless: no. a later mask by field is one change of `asSnapshotSafe`, and a resnap of the 29 entries
- orphaned: no. none, the shape of the block is snapped live in the suites that own their ledger
- **not the same as** blocker.1 of the budget part (`asUpkeepless` in the reports suite), which is repaired: that one cut lines from a suite that owns its ledger. this one is the mask of a suite that does not. if the two are one concern, that concern is conceded and this fulcrum has no dispute
- **one claim of the drafts left out:** they cited `roles.mech.day.acceptance` as a suite that snaps the block. that suite is now `roles.mech.day.integration.test.ts`
- **confidence:** 65%. the reviewer may say a mask by field is possible, since the lines do not differ much
- **where:** `blackbox/.test/infra/invokeRhachetCliBinary.ts`, the five snapshot files above
- **verdict:** null
