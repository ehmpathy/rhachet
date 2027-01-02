# F55 — an unrun event is reliability; a done one is observability

- **fork**: a stream's event ledger reaches its byte cap and every event in it is owed a run, so none
  may drop. (a) refuse the next `set`, exit 2, and size the cap so this stays rare; (b) drop the
  oldest quarantined event; (c) grow past the cap
- **taken**: (a), ruled. the ledger serves two needs by event: an event owed a run is reliability
  and is never dropped; once its run is done it is observability, dropped past either of two
  thresholds, `ledger.bytes` and `ledger.age`
- **rework**: clean — one eviction rule and one refusal in the `set` path
- **confidence**: 85% — the split and the refusal are ruled. two parts are best-guessed: a
  quarantined event counts as done, so it ages out like a `ran` one; and `ledger.age` defaults to 30
  days
- **where**: the sock catalog `.the ledger`; `[i018]`
- **verdict**: ruled 2026-12-03 — (a); the quarantined-as-done read and the 30-day default open for
  the wisher. since F103 both thresholds are rhachet's own values, `'MiB 10'` and `'P30D'`, never a sock's keys
