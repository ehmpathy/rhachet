# S144 — every skill and every trigg has a uri, and no budget fails a build

## .said

2026-12-29, on whether absent budgets fail a package's build, and on the table of who a fault blocks:

> yeah no budget should fail too. and did we get the updated version of this formalized so no one misses the requirements?

on a hook named by a bare `onStop`:

> onStop? you think all the other triggs get a uri and not hooks? hook://onStop

> what other discoherence exists? review against it

> and do we need to formalize the uri invariant for mechs? that each trigg and skill is addressable via a uri? why do i even have to say this

## .settled

- a package's role with no token budget, or no mech budget, fails its build, as one with no `boot.yml` does
- the table of who a fault blocks is a requirement
- a hook's trigg is `hook://onStop`
- each skill and each trigg is addressable by a uri, as an invariant

## .landed

| where | what |
|---|---|
| requirement 41, requirement 37 | the table; both budgets |
| `[i002]` | the uri invariant |
| F108, F112 | `hook://`; the address of a keep |
| F113 | the coherence review, kind by kind |
| each hook sample | `source: 'hook://onStop'` |
