---
rework: clean
revoke: two-way
---

# F371: the gate alone composes an invocation's record

- **the fork:** who writes the ledger line of an invocation that owes a strike. (a) the gate where naught is owed, and the settler, in typescript, where a strike is: two composers of one shape. (b) the gate composes it always; where a settler is owed, the line goes into the invocation's file, and the settler adds the strike and its own cost, then appends it.
- **taken:** (b). the file gets `record <json>` with `strike: null`, and `settle <n>` per try. a gate that finds a dead gate's file composes that line too: its verdict where it had one, else `lost`. after `settleTries` the gate appends the line itself, with no strike, and drops the file.
- **weighed:** two composers would drift, and the figures are in the gate's memory at the end anyway. a settler that fails loses no record this way. typescript still composes the records of what no gate watched (`unwatched`).
- **the ram of the watch itself** is read from `VmHWM`, not `getrusage`: the latter carries over the peak of whoever started the gate, 38 MB of node in a test.
- **what it costs:** the file is some 4 KiB larger while a settler is owed. a line put on record after three failed tries has no strike, so a settler that always fails never quarantines; its fault is named in the clone's stop instead.
- **confidence:** 93%. low point: whether three tries is right for a box that is starved for minutes.
- **where:** `gate/native/src/record.rs`, `reap.rs`; contracts 9 and 20; codepaths a and c
- **verdict:** null
