---
rework: clean
revoke: two-way
---

# F380: a lost invocation is found by one piece of code, in the gate

- **the fork:** contract 20 has `setMechInvocationsLostReaped` find each invocation file whose gate died. the gate does it at each start; a stop, a wake, and the dispatcher want it too. write it a second time in typescript, or ask the gate?
- **taken:** the gate has a mode, `mech.gate reap <worktree>`. the typescript operation runs that, and says `reaped`, or `unable` where no gate can run.
- **weighed:** a second reader in typescript needs a second parser of the invocation's file, a second reader of a node, and a second lock that agrees with rust's. on a box with no gate no invocation file is ever made, so naught is left to find there.
- **confidence:** 95%. one parser and one lock can't drift apart.
- **where:** `gate/native/src/{reap,main}.rs`, `invocation/setMechInvocationsLostReaped.ts`
- **verdict:** null
