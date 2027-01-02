# F54 — a repeat exits zero

- **fork**: `rhx set sock://<source>` meets an `id` already in the stream's event ledger, for the same recipient (F121). (a) exit 0, stdout
  `{"repeat":"<id>"}`; (b) exit 2, as a constraint
- **taken**: (a). `set` is idempotent: a redelivery converges to the same end, so it is a success. a
  feeder that drains a queue deletes its message on any exit 0, with no special case
- **rework**: clean — one exit code in the `set` handler
- **confidence**: 100% — ruled by the wisher
- **where**: the sock catalog `.the event line`; `[i018]`; `g007`
- **verdict**: ruled 2026-12-03 — (a)
