---
rework: clean
revoke: two-way
---
# F455: a job line that can't be read is an exit 1 of an `invocation` alone

- **the fork:** a settler is given a line with a word it knows, and fields it can't read. (a) an exit 1 for each such line; (b) an exit 1 for an `invocation`'s, and the rest named on stderr; (c) as it was: each is passed over as a newer gate's, exit 0
- **taken:** (b). a word it doesn't know is still a newer gate's, named, exit 0
- **weighed:** an exit 1 has one use: the gate keeps an invocation's file for the next try. `awake`, `ledger`, `kills`, and `unwatched` have no such file, so there it would save naught, and would have a sound `invocation` beside it settled once more. (c) lost a strike and its record in silence
- **no loop:** the gate tries one file `settleTries` times at most. then it puts on record what it knows, and a stop tells of the rest. so a gate that writes an `invocation` this settler can't read costs that many starts, and no more
- **limit:** the stderr of a settler that a gate started goes to `/dev/null`, so a bad line of the other four is seen by whoever runs one by hand, and by the tests that share one list
- **confidence:** 90%
- **where:** `src/domain.operations/mech/invocation/{asMechSettleJobs,execMechSettle}.ts`, `src/.test/assets/mech/settleJobs.tsv`
- **verdict:** null
