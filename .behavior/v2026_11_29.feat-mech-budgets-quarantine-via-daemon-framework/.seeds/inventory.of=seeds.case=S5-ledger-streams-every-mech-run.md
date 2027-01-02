# S5 — the ledger streams every mech run

## .said

and we need the ledger (or a better term for it) which streams logs of all the mech's we've seen and their cost

that way we can see what consumes cost from each clone and tune

knawmean?

thats a core part. measure to move

## .settled

every mech run writes one ledger record with its cost and the clone that ran it. `ledger` reads
the stream (and follows it live); `statistics` ranks what consumes cost, per clone and per mech;
`cost` sets each budget beside what was measured. the record is the input to every tune.

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` | .the verbs, .the ledger |
| `1.vision.experience.case=13.measure-to-move.md` | new |
