# rule.forbid.consumers-who-suffer-for-supplier-sins

> **a check pesters only the party who can repair what it found. a defect in a supplier's file is
> never held, warned, or named at a consumer's stop.**

a **consumer** is the repo that links a role. a **supplier** is the package that publishes it. a
defect belongs to whoever wrote the file:

| the file | owner | at the consumer's stop |
|---|---|---|
| a `.this` role | consumer | held, every stop, until solved |
| a file a mod supplies, under `.agent/repo=.mods` | consumer | held, every stop, until solved |
| a published file of an upstream role | supplier | silent |

## .why

- a consumer cannot repair a supplier's file. a hold it cannot clear stalls every turn; a warn it
  cannot act on teaches it to skip warns
- the supplier is the one party who can solve it, so the check belongs at the supplier's gate:
  `rule.forbid.suppliers-unhalted-at-introspection`
- a mod is the consumer's own write, so its defect is the consumer's sin, whatever role it mods

## .the test

> **could the reader of this line open the file and solve it, in this repo?**

yes → hold or warn here · no → this is the wrong gate; move the check to the owner's

| when… | then… |
|---|---|
| a stop, hook, or receipt names a defect | ask whose file it is first |
| a defect sits under a mod view (`.agent/repo=<pkg>/role=<role>/`) | 🔴 read its realpath: under `.agent/repo=.mods`, it is the consumer's (`getAllRoleContentDefectsAtSource`) |
| a supplier's defect seems worth a notice | the notice belongs at the supplier's publish, never at each consumer |
| a birth renders past a supplier's defect | the one-time receipt may name its levers (upgrade, mod, report); the stop never repeats it |

## .enforcement

- a consumer's stop held on a supplier's file = **blocker**
- a consumer's stop that warns on a supplier's file = **blocker**
- a consumer's own defect (a `.this` role, a mod file) left unheld at an armed stop = **blocker**

## .see also

- `rule.forbid.suppliers-unhalted-at-introspection` — the peer: where a supplier's sin halts
- `rule.forbid.content-checks-that-halt-enroll` — a content defect never halts a birth
- `isRoleContentDefectOfConsumer` — the one transformer that decides ownership
