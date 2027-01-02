# F32 — a mech started by time and by message is a sock with `every:`

- **fork**: the wisher asks whether one daemon may be both cron and sock. (a) refused: pick one;
  (b) two mechs, a cron and a sock, that share a lock so runs never overlap; (c) a `sock:` mech
  may carry `every:`; the framework enqueues a tick into the sock's own queue each period
- **taken**: (c). one queue means one order and one run at a time with no lock between mechs
  (`[i005]`). (b) splits one budget and one strike count across two names for one mech
- **tick dedupe**: a tick is enqueued only if no tick already waits; a tick that would be a second
  waiter is skipped and recorded. so a slow run never piles up ticks, the cron rule, while every
  message is still kept, the sock rule
- **rework**: clean — one field on a sock mech
- **confidence**: 80%
- **where**: yield `.how it works`; `case=14` [t2], `case=15`
- **verdict**: superseded by the wisher — cron and sock are two mechs, each set, budgeted, struck,
  and quarantined under its own kind and slug, even with one slug and one command (`[i006]`).
  `every:` on a sock is not a field. work both need warm lives in a keep (`case=15`)
