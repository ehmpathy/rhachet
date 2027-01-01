---
disputes: ergo-contract-snapshots/i003/blocker.7
rework: clean
revoke: two-way
confidence: 80%
verdict: null
---
# F512: the hook sync report of `rhx init` is cut in jest, and snapped whole on the real program

- **the fork:** `invokeInit.integration.test.ts` cuts the `🔭 … 💡 tip` span out of a migration snapshot. a reviewer wants it masked and kept. (a) keep it in that snapshot; (b) leave the cut, since the span is pinned whole where it can be made true
- **taken:** (b). jest can load no role package by a dynamic import, so what the span says in that suite is of jest alone, and a snapshot of it would pin a fault of the harness
- reachable: no. a change of the span's lines turns red the acceptance snapshots at once: `blackbox/cli/__snapshots__/init.hooks.acceptance.test.ts.snap`, `init.acceptance.test.ts.snap`, `init.incremental.acceptance.test.ts.snap` and more, each with the span on the real program
- rational: no. to keep it would snap a span that differs from what a person meets
- relevant: no. the case claims the migration report, and says so in the note above `asMigrationReportOnly`
- baseless: no. checked the note above the cut in `invokeInit.integration.test.ts`, and the snapshots that carry `🔭 search for linked roles with hooks...`
- reckless: no. to mask it is a few lines, but it would be a wrong baseline
- orphaned: no. none, the span is pinned on the real program
- **confidence:** 80%. the rule says never to cut; the note gives the ground, and the real program has the text
- **where:** `src/contract/cli/invokeInit.integration.test.ts`, `blackbox/cli/__snapshots__/init.hooks.acceptance.test.ts.snap`
- **verdict:** null
