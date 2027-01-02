# domain.term: fault

term.chosen   = fault
term.kind     = noun
term.boundary = mech
term.parent   = `term=fault`
term.status   = DECLARED
term.synonyms.forbidden:
- violation
- invalid
- error
- issue

## .what

**one mistake in a file an author wrote: a role's `mech.yml`, a mod, or the repo's own budget file.** it says which file and line, what is
wrong, a value that would fit, and what applies until it is fixed.

its object is `MechManifestFault`: it is of a manifest (`term=mech.manifest`), never of an invocation.

it is `term=fault` in one place: what comes from outside our code is answered with data, never with a throw. so a parser returns the
sound part and its list of faults. an error of our own is a **defect**, never a fault, and is a `MalfunctionError`.

- told apart from a **strike** (`term=mech.budget.strike`): a fault is about what was written, a strike about what an invocation did

## .refs

- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech/define.who-a-fault-blocks.md`

## .reason

- `term=mech.fault._.choice.reason.md`
