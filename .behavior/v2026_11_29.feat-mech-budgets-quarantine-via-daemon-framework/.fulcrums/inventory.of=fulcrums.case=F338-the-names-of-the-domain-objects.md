---
rework: clean
revoke: two-way
---
# F338 — the names of the domain objects

- **fork**: which word does each object have? each was named as it came up, by a peer review or a fulcrum, so some were vague and two were one word for two concepts
- **taken**, each ruled by the wisher (S174):

  | was | is | why |
  |---|---|---|
  | `SockEventEntry` | `MechSockEventRecord` | an entry is what registers a skill on a trigg; this is a record in a ledger |
  | `MechRunRecord`, `MechRunOutcome` | `MechInvocationRecord`, `MechInvocationOutcome` | a refused call has a record, and never ran |
  | `MechRunWhy`, the field `why` | `MechInvocationOutcomeCause`, `cause` | a noun, as its peers are |
  | `MechFault` | `MechManifestFault` | it is of what was written, never of a run |
  | `MechFixedLimit` | `MECH_BUILTIN_LIMITS`, grouped by what each limits | it is one table of constants that ship with rhachet, and no kind of object |
  | `MechStrike` | `MechBudgetStrike` | it is of a budget |
  | `MechQuarantine` | `MechQuarantineOrder` | the quarantine is the whole system. an order says who is confined, by whom, since when, and why, and it is lifted |
  | `MechNotice` | `MechNotice` | it stays: a notice may be of a wait, or of a unit, and not only of a quarantine |

- **invocation, and run**: an invocation is each time a skill is called; a run is one that began. so each run is an invocation, and a refusal is one with no run
- **weighed and passed over**: `MechQuarantineInmate`, which names who is confined, where the object says also by whom and why; `MechQuarantineRecord`, a word the ledger has; `MechBudgetBreach`, since a breach is what a run did, and a strike is the mark for it
- **the fulcrums before this one** have the older names; the table pairs each with its new one
- **rework**: names alone, before any code
- **amends**: F167, F240
- **confidence**: 97%, ruled
- **where**: blueprint, contracts 8, 9, 10, 18; `[g005]`, `[i013]`; the terms
- **verdict**: ruled 2026-12-30
