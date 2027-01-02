---
rework: clean
revoke: two-way
---

# F396: which shoehorns went, and which stay

- **the fork:** a shoehorn is a fact put where it does not belong: a null that stands for a kind, a list kept in step with another, a key joined and split again. which of those found in the mech code are worth a new shape?
- **taken:** ten went. a scope, a sum's owner, a trigg seen, and a told text are now unions by kind; a disk sum has its own list of what it counts; lookups are by structured keys.
- **weighed:** four stay. a quarantine's reach has nulls, since null there means "every one" and is read so. a record's disk figures are null where no gate could count them. `strikes 'yes'|'no'` is a word of the gate's file format. `'*'` in a budget's address is what an author writes.
- **confidence:** 90%
- **where:** `src/domain.objects/mech/{MechScope,MechSumOwner}.ts`, `mech/triggs/getAllMechTriggsSeen.ts`, `mech/report/`, `src/utils/genLookupMade.ts`
- **verdict:** null
