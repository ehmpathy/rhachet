---
rework: clean
revoke: two-way
---

# F343 — no raw id

- **fork**: what is an identifier called? (a) `id`, wherever there is one; (b) a word that says who named it
- **taken**: (b). a `slug` where we named it, an `exid` where another system did, a `uuid` where it was drawn at random. never a bare `id`
  - an invocation, a `keeper-stop`, and an entry each have a `slug`; a session with no clone, and an event, have an `exid`
  - a constraint has a number; the kernel's boot id keeps the kernel's own word
- **why**: a reader has to know whether one may be read, composed, or only compared, and `id` says none of it
- **what it costs**: a rule brief more in the boot, as a path: 14,855 of its 15,000 tokens. names from before, in code this work doesn't touch, stay till they are touched
- **amends**: F340, by the place of the name: at the head of the record, so that one that was refused has it too
- **confidence**: 97%, ruled
- **where**: blueprint, the contracts' preamble and contract 9; `g005`; `rule.forbid.raw-id.md`
- **verdict**: ruled 2026-12-30
