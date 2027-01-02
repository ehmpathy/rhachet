# i019 — an `exid` is a repeat exactly while the event ledger records it

## .statement

an `exid` reads `repeat`, exit 0, and runs naught (F54), exactly while a sock copy's event ledger still
records it. a ledger is one per copy, and keeps each event once, with a status per entry. the event ledger drops only
events whose run is done (`ran`, or moved to the event quarantine), oldest first, past its byte cap or its age cap; an `exid` it has dropped is new again. no `exid` is forgotten while the
event ledger records it, and none is remembered after.

## .baseline

the copy of `sock://github.events` has an event ledger capped at `'MiB 10'`, as rhachet caps every one. a delivery set on monday, then again on
tuesday while monday's record stands, reads `repeat`. a replay six weeks later, after the cap
dropped monday's record, reads `kept` and runs.

## .boundary cases

- `rhx get sock://<source> --exid` on a dropped `exid`: `absent`, the same answer as one never kept
- the oldest record still in the event ledger: shown with its `keptAt`, so an operator sees how far
  back the dedupe reaches
- a quarantined event: done, so dropped by size or age like a `ran` one; until then its `exid` stays a
  `repeat` (F55)
- a done event older than rhachet's age cap (`'P30D'`): dropped at the next set or run of that
  copy, whatever the size
- a cap lowered by a later rhachet: applied at the next set, under the same rule
- an event not yet run: never dropped (`[i018]`)

## .break paths

- an `exid` called a repeat with no record to show for it · an `exid` run twice while its record stands · a dedupe
  index that drifts from the event ledger · an event ledger that grows past its byte cap with no
  refusal · a done event kept past the age cap

## .demo

`case=15` [t1]
