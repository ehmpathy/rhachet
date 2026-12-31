---
rework: clean
revoke: two-way
---

# F340 — each kind of ledger fact has its own fields

- **fork**: what is one line of the run ledger? (a) one flat object with every field any line may need, and an `event` that says which are null; (b) that object, with its
  fields in groups; (c) a union of six kinds, each with its own fields, and the largest of them in groups
- **taken**: (c). `MechLedgerRecord` is an `invocation`, a `keeper-stop`, a `quarantine`, `upkeep`, `ticks-missed`, or an `event-refused`. all share `kind`, `at`, and `tree`
  - an `invocation` says what was `called`, by which `caller`, its `outcome`, its `strike`, and its `run`: what it `used`, what `slowed` it, what the `cleanup` found, and how
    full it was `around` it
- **why**
  - the flat one had some 30 fields, and a reader had to know by heart which `event` leaves which null. a field that is null because it is some other kind's says naught
  - how a run ended was said twice, once by `MechInvocationOutcome` and once by `event`, `exit`, `struck`, `key`, and `cause`, and the two could disagree. now the record has the
    outcome itself
  - a lifted order, a missed tick, and a kept process that broke its cap are no call of a skill, yet each was an `invocation`'s record
- **(b) falls** since it groups the fields and leaves the nulls: a missed tick would still have an empty `run`, an empty `caller`, and an outcome that is none
- **settled with it**
  - `tree` is at the head of each record, not in `caller`: a report picks by worktree first, before it knows the kind
  - a cron's tick that passes while its last run is alive never calls the skill, so it goes with the ticks a box slept through, in `ticks-missed`. a tick that finds no room, or
    a quarantine, did call it: an `invocation` that was `refused`
  - `strike` is apart from `outcome`: a run may end well and leave a process, which strikes; and a run of many events may break a key and strike no one
  - `cpuShare` goes: a report works it out from cpu and wall. `queued` is now `slowed.byBox`, and `spread` is `slowed.byBudget`
  - `watch: lost` goes, since `outcome.how` says `lost`
  - a refusal by a quarantine has its record as any refusal, and its gate counts in what the watch cost
- **what it costs**: longer lines, by the names of the groups. the widest line has 4,080 bytes at most, of the 4,096 that one append may have
- **amends**: F167, F172, F240, F315, F339; and by name alone F16, F170, F325, F330, F332, whose rulings stand
- **confidence**: 95%
- **where**: the blueprint, contracts 8, 9, 10, 17; `g005`, `i013`; `define.strike-and-quarantine`; `term=mech.budget.ledger`, `term=mech.budget.spread`
- **verdict**: the split ruled by the wisher, 2026-12-30; its two smaller choices, where `tree` sits and what a missed tick is, best-guessed
