# S160 — a bare budget key is the maximum, and the trigg cap has its shape

## .said

2026-12-30, to "a repo-wide trigg cap or ban: does this shape work?":

> yes. also, lets make per.maximum the _default_ selection and not need to specify it unless desired. i.e.,
> budget.time.wall should default expand to budget.per.maximum.time.wall

## .settled

- the shape put to them for S158 is agreed: in `.agent/budget.mech.yml`, under `triggs.<kind>[]`, found by `source`, with a `budget` to cap it or a `forbid: { reason }` to ban it
- in a budget with layers, a key with no layer in front of it is `per.maximum`

## .landed

- F295 (the bare key), F296 and F297 (the shape)
- vision, point 1 and its samples; usecase 2; matrix 3
- blueprint, contracts 1 and 3; `[i004]`, `[g001]`, `define.mech-yml-layers.md`, `howto.declare-a-mech.md`
