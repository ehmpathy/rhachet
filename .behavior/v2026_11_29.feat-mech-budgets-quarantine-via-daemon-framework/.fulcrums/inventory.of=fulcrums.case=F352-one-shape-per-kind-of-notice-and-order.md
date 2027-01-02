---
rework: clean
revoke: two-way
---

# F352 — a notice and a quarantine have one shape per kind, and a cause is a closed set

- **fork**: three shapes still had what the ledger's record was split for: a notice with fields null for another kind; a quarantine with a `reason` that is null where it has strikes; an event's `cause`, any string at all. (a) leave them, as they are small; (b) the same cure as for the ledger
- **taken**: (b). `MechNotice` is a union of three. `MechQuarantineOrder` has `set`, a `MechStamp`, and `grounds`, which is strikes or a reason, never both. `cause` is a `MechSockEntryCause`, made of the words declared already
- **why**: a review of the older blueprint by the new shape rules alone found all three (`rhachet-roles-ehmpathy#1956`, `#1957`). the last one isn't for looks: which events wait for room is read off that word, so a misspelled one would strand an event
- **amends**: F338, F340, by the shape
- **confidence**: 91%: the class of defect is one the wisher asked to be cured wherever it is; `grounds` as the word is best-guessed
- **where**: blueprint, contracts 9, 10, 12, 16; `case=3`
- **verdict**: null
