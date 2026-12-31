---
rework: clean
revoke: two-way
---

# F387: how `mech ledger` and `mech statistics` read

- **the fork:** each may tell far more than fits on a screen. what is left out unasked, and how far back does each look?
- **taken:** `cost` looks back 7 days, `statistics` 24 hours, `ledger` one hour. `statistics` ranks 20, five parts each, the quarantined first. `ledger` prints as it reads and ends with its count; `--output json` is one record per line. `--follow` alone looks forward only; with `--since` it prints that span first. one invocation, by `--invocation`, is looked for on the whole box, takes no other pick beside it, and comes with its last 1,000 lines of the journal. rhachet's own upkeep records are never shown.
- **weighed:** one span for all three is easier to recall, but a week of `ledger` is a wall of text, and an hour of `cost` says naught of a budget.
- **confidence:** 90%
- **where:** `invokeRolesMechLedger`, `invokeRolesMechStatistics`; `getAllJournalLines`
- **verdict:** null
