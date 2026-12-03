# S6 — rewind to the vision; `rhx brains auth get|set|use|del` is the only contract

## .said

> the point of this work is to eliminate the need for that adhoc brains.auth.usage

(commander, #760 review thread r4665667045, 2026-11-23)

> what? why wouldnt we require the scope be chosen as an input? did you simply take the wish as gospel and not skepticize any of it?
>
> no, rethink this from the ground up,
>
> the `rhx brains auth get|set|use|del` is the only contract you must maintain
>
> you should learn from brains.auth.usage
>
> not replicate all its garbage mistakes

(commander, #760 review thread r4665686686, 2026-11-23)

> rewind back to the vision and skepticize everything
>
> make a proper solution, dont adopt all the garbage from the initial slop poc

(commander, #760 review thread r4665692542, 2026-11-23)

## .settled

- the work exists to replace the ad hoc usage command, so naught in rhachet may lean on it, match it,
  or share its storage for compat
- the only contract to keep is the verb set `rhx brains auth get | set | use | del`; every input,
  default, slot, owner, and scope model behind it is open
- the scope of `use` is a required input, never a default
- `del` is part of the contract and is owed
- the route rewinds to `1.vision`; the vision is rewritten with a skeptic's pass over every choice
  the poc made, and each choice is kept only on its own merit

## .landed

| where | what |
|---|---|
| route | `1.vision` rewound |
| #760 threads r4665667045, r4665686686, r4665692542 | replies that name the rewind and the concessions |
