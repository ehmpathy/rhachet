---
rework: clean
revoke: two-way
---

# F342 — one word: invocation

- **fork**: F338 had two words, an invocation for each time a skill is invoked, and a run for one that began. (a) keep both; (b) one word, `invocation`, everywhere
- **taken**: (b), in code, on the cli, on disk, and in prose
  - the record has `slug`, `invoked`, `invoker`, `outcome`, `strike`, `waited`, `report`, and `overhead`. `report` is null where it never began
  - `ledger --invocation <invocation>`; `last-invocation-alive`; the mech ledger; the gate; an invoker and its invokee
  - an event's file has `entries`, and each entry's status is `kept`, `served`, or `failed`
  - the flat file's `per` line has what binds one invocation, beside its `box` and `sum` lines
- **why**: the `outcome` says already whether it began, so the second word told a reader naught, and code had to choose between the two at each name
- **what stays**: the verb, as in "a cron runs its skill"; `rhx run`, and the code behind it; `call`, which is one kind of trigg, a direct one
- **amends**: F338, its split of the two words; F340, the names `called`, `caller`, and `run` of its record's fields. fulcrums before this one keep the older words
- **confidence**: 97%, ruled; the four field names best-guessed
- **where**: the whole blueprint; the vision, its cases, both criteria; `g005`, `g007`, `i013`; `term=mech.invocation`
- **verdict**: ruled 2026-12-30
