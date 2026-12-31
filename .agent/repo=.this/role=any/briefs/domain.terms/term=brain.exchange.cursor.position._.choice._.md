# domain.term: brain.exchange.cursor.position

term.chosen   = position
term.kind     = noun                 # a field of the cursor, one per episode file
term.boundary = brain.exchange.cursor
term.synonyms.forbidden:
- offset
- watermark
- checkpoint          # `checkpoint` is a route word for a milestone
- mark

## .what

**where a cursor has read to in one episode file: `{ episode, byte }`.** every exchange before the
byte is passed (its event was `kept`); every one after it is unread. a cursor has one position per
episode file of its clone (F25), since a compaction or a resume starts a fresh file.

lag = the count of matched exchanges past the position, and the age of the oldest.

## .refs

- `.behavior/v2026_12_05.feat-intake-cursors/1.vision.yield.md` § the operator (json `positions`)
- `.behavior/v2026_12_05.feat-intake-cursors/.fulcrums/inventory.of=fulcrums.case=F25-a-position-is-kept-per-transcript-file.md`

## .reason

- `term=brain.exchange.cursor.position._.choice.reason.md`
