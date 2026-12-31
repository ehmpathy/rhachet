# rule.forbid.blocks-on-enrollment

> 🔴 **never block `rhx init`, `rhx enroll`, or a brain's boot over a broken role, mod, or `mech.yml`. skip the broken
> part, name it with its fix, and complain at the stop until it's fixed.** a hard invariant.

## .why — a block there is a deadlock

a clone is what fixes the fault. block its enrollment, and only a human can, by hand.

| you would write | write instead |
|---|---|
| 🔴 "refused at `rhx init`", "enroll exits 2", "the boot fails" | that one part is skipped and named; all the rest installs; exit 0 |
| an absent package, budget, timer, or os feature stops the init | the same |
| a check that must block | block a package's build (`rhx repo introspect`), or a clone's stop |

the stop is where it can't be missed: it refuses the first stop of each turn until the fault is fixed, a later one
only for a fault that is new since, and no stop twice in a turn for one fault, so one a clone can't fix never loops it.

## .the test

> **when this check fires, can a clone still be enrolled to fix what it found?** no → forbidden.

blocker: any design, doc, or code path that blocks one of the three, or a proposal of one. a flag the caller mistyped
may still be refused.

⇒ the constraint `i020`, `case=i020-no-fault-ever-blocks-an-enrollment`, in `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/constraints/`. which fault blocks whom: `behavior/domain=roles.mech/define.who-a-fault-blocks.md`
