# F223 — a place is taken, then counted

- **fork**: F195 counted the runs outside the first `width` places, and tried that many fewer. a width goes from 8 to 4 while the runs on places 4 and 5 are alive: one is outside, so places 1 to 3 are
  tried, all free, and five run under a width of 4
- **taken**: where a run alive has no place among the first `width`, a start takes any free place and then counts: the runs outside, and the places taken, its own among them. more than `width` → it
  lets go, and waits or is refused as with no free place
- **one start at a time does that**, under a lock of its own per width, for as long as the count takes. else two that start at once would each count the other, and both let go: a call would be struck
  with a place free
- **a place is looked at, never tried**: the kernel says whether a lock is taken with no attempt to take it, so a count disturbs no peer
- **where none is outside**, the locks of the places alone say it, as before, and that lock is never taken
- **the rung**: constrain
- **amends**: F195
- **rework**: clean · **revoke**: two-way
- **confidence**: 94%
- **where**: blueprint, contracts 19 and 20, codepath a; `[i005]`
- **verdict**: best-guessed 2026-12-30, from a peer review
