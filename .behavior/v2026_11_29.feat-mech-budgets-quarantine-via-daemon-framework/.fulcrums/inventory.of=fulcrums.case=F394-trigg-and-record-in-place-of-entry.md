---
rework: clean
revoke: two-way
---

# F394: `entry` goes: a role declares a trigg, and a ledger has records

- **the fork:** `entry` named two unlike parts: one declaration on a trigg, and one line of the ledger. the ledger's half was settled for `record`. what of the other: a new word, or `trigg` itself?
- **taken:** `trigg` is what a role declares. what fired an invocation is an address, `cron://PT1H`, and it may match many triggs. the flag, the env key, the json keys, and the briefs all say so.
- **weighed:** a third word for the declaration would leave `trigg` with no plain sense of its own. the cost: a quarantine is on a skill at an address, which may be more than one trigg, so those sentences now name the address.
- **confidence:** 91%
- **where:** `src/domain.operations/mech/**`, the gate's `trigg8`, `MechLedgerRecord`, the briefs. the route's own docs keep the older word, and the blueprint says so at its top
- **verdict:** null
