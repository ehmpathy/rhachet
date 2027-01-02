---
rework: clean
revoke: two-way
---

# F373: a disk rate is paid by the next write, and a count has one field more

- **the fork:** "a write adds its length over that rate, and is let through once that time has come" reads two ways: (a) a write waits till it is itself paid for, or (b) till what was written before it is.
- **taken:** (b). so one short write never waits, and a stream of them is slowed just the same.
- **weighed:** by (a) each lone line of a log is late by its own length, for no gain. by (b) one very long write passes at once, and the next one waits for it: the total over time is equal.
- **the rest, each small:**
  - a count has a seventh field, all that was ever written, so a record can say a mean rate
  - a cap that isn't there is the largest number, since `'B 0'` is a cap
  - a scan counts a dir's own blocks, and a write counts by how much its file grew, so to write over what is there costs naught
  - `self` where this invocation wrote more than half of the sum's cap, as F206 has it for ram
  - a waited write on its way out of a cancelled invocation reads `ENOSPC`
- **confidence:** 94%
- **where:** `gate/native/src/count.rs`, `disk.rs`; contract 15
- **verdict:** null
