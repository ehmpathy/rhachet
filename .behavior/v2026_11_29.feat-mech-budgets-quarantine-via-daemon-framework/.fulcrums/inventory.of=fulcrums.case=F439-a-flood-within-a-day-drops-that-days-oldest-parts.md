---
rework: clean
revoke: two-way
---
# F439: a flood within one day drops that day's oldest closed parts

- **the fork:** the ledger is capped at `'GiB 1'`, and drops whole days, never today's. a flood in one day outgrows the cap. which gives, the cap or the rule on today?
- **taken:** the cap stays true. today's oldest closed parts go, never the part that is written to
- **weighed:** to keep all of today would let one loop fill a disk, the very harm this work is against
- **limit:** a report over such a day says that the day is there in part. `ledger --output json` doesn't say so yet
- **confidence:** 88%
- **where:** `mech/ledger/setMechLedgerWithinCap.ts`; the invariant i014
- **verdict:**
