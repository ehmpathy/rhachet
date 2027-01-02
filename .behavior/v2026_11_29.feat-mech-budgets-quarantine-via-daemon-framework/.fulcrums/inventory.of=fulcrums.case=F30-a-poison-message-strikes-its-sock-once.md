# F30 — a poison message strikes its sock once, then is quarantined apart

- **fork**: a sock message is retried up to 3 tries, then quarantined apart from the mech, and its
  addressee clone is told (ruled). but each cancel is a strike (`[i008]`), and three strikes set the
  quarantine of the mech (`[i009]`). so one poison message, retried, would quarantine the whole sock in three tries,
  and the message quarantine would never matter. (a) every try strikes the mech; (b) the first
  cancel of a message strikes the mech, each retry of that same message strikes only the message
- **taken**: (b). the defect a retry exposes is the message's, not the sock's; to quarantine the sock
  for it blocks every healthy message behind it. a sock that fails three distinct messages is still
  quarantined, as `[i009]` requires
- **replay**: `rhx roles mech quarantine get --messages` lists them; `del --message <id>` moves one
  back to the tail of its queue for one more try
- **rework**: clean — the strike counter keys on the message id for retries
- **confidence**: 65% — it bends `[i008]` (one strike per cancel) for retries
- **where**: `i005`; yield q23
- **verdict**: open
