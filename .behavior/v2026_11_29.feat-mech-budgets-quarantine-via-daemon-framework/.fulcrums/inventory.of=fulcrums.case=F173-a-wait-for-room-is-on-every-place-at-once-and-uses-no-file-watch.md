# F173 — a wait for room is on every place at once, and no part of this relies on a file watch

- **amended by F284**: once room comes, the gate starts over; for an event it ends, with `room`, and its wake starts over
- **fork**: a hook waits for a place in a full width (F157). on what?
  - (a) on the lock of one place: with a width of 2, where that one hangs and the other frees, the guard denies with room to spare
  - (b) on a file watch over the dir of places, by inotify
  - (c) a small child per place, each asleep on its own place's lock. a lock belongs to the open file, which the child shares with the
    gate, so what a child gets is the gate's
- **taken**: (c), made only once every place is found full
- **probed**, `rhx mech.gate.life.probe`, 2026-12-30: one of two hangs and the other ends at 200 ms, by itself or by `kill -9`: taken at once,
  both times. seven at once on a width of 2, 100 ms each: all seven in, done at 412 ms
- **why not (b)**: it was tried first, and got no wake at all. linux gives a user 128 watch instances, and the commander's box had none
  left. so no part of rhachet may rely on one: `ledger --follow` looks at the file's size four times a second while a person watches it
- **rework**: clean — one file of the gate
- **confidence**: 95%, probed
- **where**: blueprint, contracts 17 and 20; F157
- **verdict**: best-guessed 2026-12-30, from a peer review
