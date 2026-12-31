# S8 — materialize the cursor alone; stream the rest; the socks are the consumers

## .said

yeah, we just need to materialize the cursor (identity + filter + storage) right? so it's not just intake, it's a full ExchangeCursor (transcript is claude's term for what we call series->episode->exchange); we don't need to materialize any files, we just need to stream the files that match their cursor filter + consumers (the socks = the consumers); right?

## .settled

- the one materialized object is the cursor: its identity, its filter, and its position
- no record file is written; matched exchanges stream from the brain's own files
- the domain object is `ExchangeCursor`; claude's "transcript" is rhachet's brain series → episode → exchange
- a consumer is a socket; a consumer and its sock are one and the same

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` § the solution | the term, the stream, the consumer as a socket |
| `1.vision.inventory.of=invariant.*` | `[i008]`: only positions persist |
