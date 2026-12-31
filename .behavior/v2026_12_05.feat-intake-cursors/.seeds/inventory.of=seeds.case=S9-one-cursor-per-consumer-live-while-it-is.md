# S9 — one cursor per consumer, evaluated only while its consumer is live; constraints itemized

## .said

each cursor should be independent of its consumers. a cursor is an event stream. it's only alive while it has live consumers (i.e., on consumer socket disconnect, once all are dead, we don't evaluate the cursor anymore for efficiency. we recheck periodically in case they come back though and .... wait, no, every cursor should be for one consumer, otherwise if one goes down temporarily but others do not, it won't catch up. also, have we caught the constraints like the other repo did based on rhachet-roles-ehmpathy architect rules?

## .settled

- a cursor is an event stream
- one cursor, one consumer: a consumer down for a while catches up from its own position, untouched by its peers
- a cursor is evaluated only while its consumer's socket is live; once it is gone, rhachet stops the reads for it
- the constraints are itemized per the architect rules: invariants, assumptions, guarantees, each with its own entry

## .landed

| where | what |
|---|---|
| `1.vision.inventory.of=invariant.*` | one cursor per consumer; evaluated only while live |
| `1.vision.yield.md` § the cursor | liveness and catch-up |
| `.fulcrums/…case=F22-…` | how a consumer's return is detected |
