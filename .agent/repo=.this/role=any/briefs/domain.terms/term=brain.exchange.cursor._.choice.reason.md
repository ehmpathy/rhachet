# domain.term.reason: brain.exchange.cursor

## .etymology

`cursor` is the wish's own title word (`feat-intake-cursors`), and the wisher named the dobj
`ExchangeCursor` (seed S8). a database cursor and a kafka consumer offset are the precedent: a
reader's place in an ordered stream it does not own.

rejected:
- `watermark` (v1, F10): a watermark names one number below which all is done; a cursor here also
  carries identity and filter, and keeps one place per episode file
- `offset`: the cursor's position is an offset per file; the cursor is more than that
- `subscription`: names the consumer's ask; the cursor is the record rhachet keeps for it
- `bookmark`: a user's analogy, good in prose (yield § how a user would describe it), too loose
  for a contract

## .evidence

- **narrative** (seeds S7–S9 of `v2026_12_05.feat-intake-cursors`): one central cursor storage per
  clone, one cursor per consumer, the cursor the only record materialized
- **decomposition**: `1.vision.experience.dimensions.md`, axes `cursors`, `consumer`, `batch`, `writers`
- **invariants**: `[i001]`, `[i002]`, `[i003]`, `[i005]`, `[i008]` of that route

## .the invariants it carries

- one cursor per `(clone, into)` (`[i001]`)
- a position never moves backward, but by an operator `set` (`[i002]`)
- a position passes an exchange only once its event reads `kept` (`[i003]`)
- only positions persist; no exchange text is written (`[i008]`)

## .disputes

none open. F10 (v1, cursor over watermark) carries into v2.
