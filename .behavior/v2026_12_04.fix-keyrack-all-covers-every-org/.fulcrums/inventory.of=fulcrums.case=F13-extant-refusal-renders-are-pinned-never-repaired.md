# F13 — extant refusal renders are pinned by this fix, never repaired by it

- **the fork**: a reviewer sees two renders that differ across surfaces: the sdk `keyrack.source()`
  refusal tree lands on stdout and stderr alike, and the cli multi-key strict branch leaves two blank
  lines before the `✋ some keys were not granted` footer where the sdk leaves one. the reviewer asks
  that the stream or the blank lines be aligned
- **taken**: pin them as they are. both renders predate #916; this fix adds a path that reaches them
  (an `@all` key answers, or does not), and the snapshot shows the render the consumer meets. a repair
  of a stream or of a footer changes a contract every consumer of `source` reads, so it takes its own
  change, its own snapshot move, and the wisher's call
- **rework**: clean — a stream move or a footer fix is a source edit plus a re-snap, with no caller
  built against it inside this repo
- **confidence**: 70% — the surprise is real, yet it sits outside the #916 scope (F6)
- **where**: `blackbox/sdk/__snapshots__/keyrack.all-covers-every-org.acceptance.test.ts.snap`,
  `blackbox/cli/__snapshots__/keyrack.all-covers-every-org.acceptance.test.ts.snap`
- **verdict**: —
