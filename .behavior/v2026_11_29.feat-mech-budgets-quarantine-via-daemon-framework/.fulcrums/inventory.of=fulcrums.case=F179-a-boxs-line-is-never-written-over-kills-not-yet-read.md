# F179 — a box's line is never written over kills not yet read

- **fork 1**: a hook starts postgres; it is killed at night; at [time 4] a call finds the box empty. (a) the call's trigg goes on the line, and the
  night's kills are then struck on it; (b) the kills are struck first, on the trigg the line still names
- **taken**: (b). `genMechKeeperBox` calls `setMechKeeperStrikes`, then writes the line, all under the box's one lock. the marker is looked for after that, so
  a third strike found on the way refuses this very run where it is for the same trigg
- **the rung**: reuse. no new part: one call moved ahead of one write
- **fork 2**: what is the window measured from? (a) back from now; (b) between the strikes themselves
- **taken**: (b). kills of [time 1], [time 2], and [time 3], read at [time 4], are three within an hour. from now, none would count
- **rework**: clean · **revoke**: two-way
- **confidence**: 95%
- **where**: blueprint, contracts 10 and 14, codepath e; `[i006]`, `[i009]`; F170
- **verdict**: best-guessed 2026-12-30, from a peer review
