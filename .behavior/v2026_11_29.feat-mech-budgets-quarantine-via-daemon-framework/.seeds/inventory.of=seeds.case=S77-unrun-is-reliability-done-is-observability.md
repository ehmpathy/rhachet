# S77 — unrun is reliability, done is observability

## .said

hmmm. so, the quarantine ledger is for observability, so it can be ttl'd and one threshold could
just be size; for the events ledger, that's reliability, so we must not lose info. let's plan to exit
2 for now but expect that the size of the ledger should be big enough for this to be a non issue in
most cases. after an event is delivered, then it's just observability again, so we can ttl via
threshold and time again

## .settled

an event owed a run is reliability: never dropped. a ledger full of them refuses the next `set`,
exit 2, and the default cap is sized so that stays rare. once an event's run is done, it is
observability: dropped past a size threshold or an age threshold.

## .landed

| where | what |
|---|---|
| F55 | ruled |
| `[i018]` | rewritten to the two grains |
| the sock catalog `.the ledger` | the eviction table and `ledger.age` |
