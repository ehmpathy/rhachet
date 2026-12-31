# F178 — a burst on a sock is capped by its connections, and the sender tries again

- **amended by F309**: every line is answered, so each kind of sender tries again
- **fork**: F176 put every sock's wakes in one slice of 2 GiB. but a wake that serves goes on as the caller of its skill's run, so a burst on one
  sock could end another sock's work
  - (a) keep the slice for the reply alone, and serve from a unit of its own
  - (b) take the slice away. each sock takes 32 connections at once, by systemd's own `MaxConnections=`; a sender that is turned away tries again,
    till its `sockReplyWait` is over
- **taken**: (b). **supersedes F176**
- **the rung**: eliminate the slice, then constrain by a line the unit had already. to send again was safe already: a repeat runs naught twice
- **probed**, `rhx mech.unit.run.probe`, 200 senders at once: with one try each, 72 were kept and 128 had no reply; with more, all 200 were kept, each
  once, by at most 32 wakes, and the run alive before the burst ended by itself. on a busy box it took some 12 s, half of it node's own starts
- **one process per sock** (`Accept=no`) would be smaller still, and was tried first: bun can't take a listener from systemd
- **rework**: clean · **revoke**: two-way
- **confidence**: 92%, probed
- **where**: blueprint, contracts 13, 18, and codepath d
- **verdict**: best-guessed 2026-12-30, from a peer review
