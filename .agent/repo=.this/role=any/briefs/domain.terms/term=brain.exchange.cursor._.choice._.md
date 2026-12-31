# domain.term: brain.exchange.cursor

term.chosen   = cursor
term.kind     = noun                 # dobj: `ExchangeCursor`
term.boundary = brain.exchange
term.synonyms.forbidden:
- watermark
- bookmark
- offset             # the cursor HAS a position; it is not one
- subscription       # a subscription names the consumer's side; the cursor is rhachet's
- intake             # the v1 word

## .what

**the one record rhachet keeps per consumer of a clone's exchange:** its identity (the clone and the
sock it feeds), its filter (`kinds`, `threshold`), and its position in each episode file.

- one cursor per sock per clone (`[i001]`)
- declared by a role beside the sock it feeds, named by that sock (F26)
- read only while its sock's copy can take an event (`[i005]`)
- a cursor status is `live`, `dormant · quarantined`, or `dormant · faulted` (see `term=brain.exchange.cursor.dormant`)

attributes: `clone` · `into` (the sock slug) · `kinds` · `threshold` · `positions[]` · `status`
refs: `clone` → a clone (by serial); `into` → a mech sock (by slug)
natural key: `(clone, into)`

## .refs

- `.behavior/v2026_12_05.feat-intake-cursors/1.vision.yield.md` § the solution
- `.behavior/v2026_12_05.feat-intake-cursors/1.vision.inventory.of=guarantee.subdomain=exchange.cursor.case=g001-the-cursor-declaration-is-stable.md`
- code: none yet

## .reason

- `term=brain.exchange.cursor._.choice.reason.md`
