# domain.term.reason: brain.exchange.cursor.position

## .etymology

the wisher's own word for what a consumer has read to (seed S7). `offset` is the kafka word and
the wire truth (a byte offset), but a position here is a pair, episode and byte, so the bare
`offset` would describe half of it.

rejected: `offset` (half the pair) · `watermark` (one global number; v1's word) · `checkpoint` (a
route term) · `mark` (too thin to search)

## .evidence

- **repo record**: a compaction starts a fresh `.jsonl` (`isTranscriptWithinSpawnWindow.test.ts`),
  and `getCloneHistoryDir.ts` names one link per episode; so one byte offset cannot place a cursor
  across a series (F25)
- **invariants**: `[i002]` (never backward, but by operator `set`), `[i003]` (passes only once
  `kept`), `[i008]` (positions are the only persisted data)

## .disputes

none open.
