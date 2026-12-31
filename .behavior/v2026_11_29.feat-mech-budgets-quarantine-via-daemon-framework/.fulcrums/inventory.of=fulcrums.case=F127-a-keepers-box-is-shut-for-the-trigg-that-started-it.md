# F127 — a keeper's box is shut for the trigg that started what is in it

- **fork**: a keeper has one box, yet a quarantine is per trigg. it is quarantined on `call`, and its boot hook calls it next.
  (a) the box is shut to every trigg until a `del`; (b) the box is shut only where the quarantine covers the trigg that
  started what is in it, and a run on another trigg opens it again
- **taken**: (b)
- **why**: `[i009]` and `[i006]` say a skill quarantined on one trigg runs on any other, and a keeper is a skill. (a) would be
  an exception that a reader must learn
- **what it means**: quarantined on `call`, so what a call started is ended and does not come back. a boot hook may start it
  anew; if it still leaks, three strikes on the hook quarantine it there too
- **and by hand**: a quarantine on `call` leaves what a hook started alive; one on every trigg ends it
- **the cost**: a leaky keeper with two triggs breaches up to six times, not three. each is stopped at its cap
- **rework**: clean — one check at the start of a run
- **confidence**: 70%
- **where**: `[i010]`, `[i009]`, usecase 13 of `2.1.criteria.blackbox.yield.md`; found by the matrix, stone 2.2
