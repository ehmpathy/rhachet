---
disputes: ergo-contract-snapshots/i003/blocker.6
rework: clean
revoke: two-way
confidence: 95%
verdict: null
---
# F511: the line of a dispatcher whose notices program failed is snapped, by the suite of tell.sh

- **the fork:** a reviewer says no test or snapshot carries the fallback line of `tell.sh`. (a) add a case to the gates suite or the acceptance suite; (b) point at the suite that has it
- **taken:** (b). `src/domain.operations/mech/notices/hooks.dispatch.tell.integration.test.ts` is the suite of `tell.sh`, and its snapshot has the line three times
- reachable: no. the three ways the line is met each have a case: [case6][t2] a program that hangs at a stop, [case6][t4] one that hangs at a boot, [case6][t5] one that exits 1
- rational: no. a second case in another suite would snap the same bytes twice
- relevant: no. the text, the glyph, the `was killed, as it is after 3s` branch and the `ended with exit 1` branch are each in the snapshot, beside who is told (the brain at a boot, the person at a stop)
- baseless: no. read `__snapshots__/hooks.dispatch.tell.integration.test.ts.snap`: the line is there with `was killed, as it is after 3s` and with `ended with exit 1`. the suite is tracked
- reckless: no. a case more is a few lines at any time
- orphaned: no. none, no text is without a snapshot
- **confidence:** 95%. the one gap is the `tell.person` file that `mech words` reads, which [case6][t2] reaches by the join and not by a line of its own
- **where:** `bin/hooks.dispatch/tell.sh`, `src/domain.operations/mech/notices/hooks.dispatch.tell.integration.test.ts`
- **verdict:** null
