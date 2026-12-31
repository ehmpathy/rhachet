# S113 — each mech has a default budget, and a maximum no mech passes

## .said

2026-12-29:

> also, on mech.yml all, we probably want to specify a default and a maximum budget, right? that way someone
> can say by default x, overridable by subbudgets; but by maximum y, which cant be overridden by subbudgets.
> right?

on the shape `mech.all`, `mech.per.default`, `mech.per.max`:

> yeah, agreed.

## .settled

- `mech.per.default` is what a mech gets where it sets no budget of its own; `mech.per.max` is what no mech
  passes, whatever it sets
- `mech.all` stays one value: a total over every live run, which no sub-budget passes already
- a role's file and the repo's file take the same shape

## .landed

| what | where |
|---|---|
| the two keys, and how the files combine | F93; `[i003]`, `[i004]`, `g001`; the yield, point 1 |
