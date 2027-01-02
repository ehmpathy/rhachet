# S108 — a rate spreads, always; a keep starts through rhachet

## .said

2026-12-28, on how a keep takes a disk key:

> why not force keeps to go through rhachet entrypoint? and why would we need a helper survive?

on a rate that slows with no strike:

> same with cpu, why not spread vs strike? or could we allow folks to choose what to do, to spread vs
> strike? and default to the failloud option to strike it when exceeds speeds?

> also, lets formalize the spread vs strike termpair for this

on an `excess` key beside `rate`:

> lets pros and cons this one more time btw. cause what happens when both rate and size are present on
> a resource? then excess becomes ambiguous right?

then the call:

> lets just start with spread always for now. and catch a dream to enable strike vs spread. and
> formalize the spread vs strike termpair

## .settled

- a rate spreads, always: a run past it is slowed, never cancelled, never struck. no key picks
- the choice between the two is a dream, not a key
- `spread` and `strike` are a term pair: the two answers to a run that passes a budget key
- a keep starts through a rhachet command, never by a process left at a run's exit

## .landed

| what | where |
|---|---|
| spread, always | F88, F22; `[i008]`; q20; the key walk; requirement 28 |
| the dream | `.dream/v2026_12_28.feat.a-rate-may-strike-instead-of-spread.md` |
| the term pair | `term=mech.budget.spread`, `term=mech.budget.strike` |
| the keep's start command | F87; `[i006]`, `[i005]`, `[i010]`, `[i011]`; `case=7`, `case=14`, `case=15`; the keep catalog |
