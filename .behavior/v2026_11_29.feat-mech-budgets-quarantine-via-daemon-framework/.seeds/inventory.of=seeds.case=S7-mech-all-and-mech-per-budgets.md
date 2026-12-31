# S7 — mech.all and mech.per budgets

## .said

right. and how about mech.all and mech.per budget? we gotta set a global budget so that new skills get auto clamped to the default. even if we want to later narrow the subskills

no. mech.per = per mech default. separate to enumeration of each skill

mech.all is cumulative simultanous

## .settled

three layers, each its own place in `mech.yml`:

- `budget.mech.all` — the cumulative budget of every mech run alive at once: the sum over all
  simultaneous runs
- `budget.mech.per` — the default budget of each one mech. a skill that lands with no budget of its
  own is clamped by it from its first run
- the enumeration of each mech by name, under its section (`skill:`, `hook:`, `cron:`, `sock:`),
  which narrows one mech apart from `mech.per`

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` | .what this builds point 1 |
| every `case=N` with a `mech.yml` excerpt | the three layers |
| `1.vision.experience.case=11.slots-refuse-the-fifth-caller.md` | `mech.all` |
| `.fulcrums/` | F3, F15, F17, F19 |
