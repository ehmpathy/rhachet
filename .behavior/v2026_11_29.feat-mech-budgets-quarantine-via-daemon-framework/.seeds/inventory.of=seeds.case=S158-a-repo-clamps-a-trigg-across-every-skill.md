# S158 — a repo clamps a trigg across every skill that runs on it

## .said

2026-12-29:

> also, do we have the ability to let a repo say that for example onTalk before send hooks for the whole repo must not take
> longer than 1sec? we want to be able to quarantine that. e.g., probably i will forbid any of those onTalk hooks in general
> since those can pretty much all be done with the lifecycle events once that ships. but we need to be able to clamp the
> triggs across all invocations, not just per skill. knawmean ?

## .settled

- a repo can cap a trigg itself, over every run on it, whichever role or skill it is
- a run past that cap can be quarantined
- a repo can forbid a trigg as a whole
- the shape of both, in `.agent/budget.mech.yml`: S160
- whether a hook that is a plain command is struck under that cap: S162

## .landed

- F296 (the cap), F297 (the ban)
- vision, point 1 and `case=13` [t7]; usecase 2; matrices 3 and 12
- blueprint, contracts 1, 3, 5, 6, 7, 13, 16, and 17
- `[i003]`, `[i012]`, `[g001]`, `define.mech-yml-layers.md`
