# domain.term: gate

term.chosen   = gate
term.kind     = noun
term.boundary = mech
term.pair     = `term=mech.settle`
term.status   = DECLARED
term.synonyms.forbidden:
- watcher
- supervisor
- runner
- sandbox
- wrapper

## .what

**the small native program each invocation of a skill passes through.** it says whether the invocation may start, sets its limits, waits beside it on
the kernel's own events, ends it at a breach, and writes its record. it lives as long as the invocation, and no longer.

it has two modes: `start`, which starts the invocation itself, and `join`, which takes in a process that is already there, as a hook is.
it decides naught of its own: each value it applies was chosen before, and whatever is rare it hands to be **settled**.

a gate of a route or of a prompt cache is not this one: each has a boundary of its own. this one is `mech.gate`.

## .refs

- `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/3.3.1.blueprint.product.yield.md`

## .reason

- `term=mech.gate._.choice.reason.md`
