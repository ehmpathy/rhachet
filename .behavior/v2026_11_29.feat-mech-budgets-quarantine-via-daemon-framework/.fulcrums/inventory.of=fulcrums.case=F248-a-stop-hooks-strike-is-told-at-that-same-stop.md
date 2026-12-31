# F248 — a stop hook's strike is told at that same stop

- **amended by F255**: so it is at each stop, not only at a turn's first or one with a mark
- **fork**: `mech notices` runs beside the hooks of its event. so a strike by a stop hook lands after that stop's notices were read, and is told one stop too late. `route.drive`, which leaves a daemon at each stop, would end a turn with a strike untold,
  hear of the first as it earns the second, and be shut with one word before it in place of two
  - (a) read the marks a second time, once the hooks are done: two reads, and a rule for which one tells what
  - (b) at a stop, start `mech notices` once the hooks are done
- **taken**: (b)
  - the dispatcher waits till each gate has no more to say, `hookWordsWait` at most, so a strike is written by then. then it looks for a mark, and starts `mech notices` where it is a turn's first stop or a mark is there
  - so that stop is refused with its own hook's strike, and the clone may mend it before the next one. it can't loop: the third strike ends the hook
  - each mark is gone before the next stop begins, so no strike is told twice. two clones that stop at one instant may both tell it
  - at a boot it runs beside the hooks, as before: a boot hook's strike is told at that turn's stop
- **what it costs**: some 40 ms at a turn's first stop, after its hooks and no longer beside them
- **what stays late**: a settler that needs more than 1 s, on a box under heavy load. its mark is there for the next stop or boot
- **the rung**: constrain
- **amends**: F168 (`notices` and `words` now share one `hookAidWait`), F238, F240
- **rework**: clean · **revoke**: two-way
- **confidence**: 92%
- **where**: blueprint, contracts 16 and 18, codepath b; usecases 8, 14, and 18
- **verdict**: best-guessed 2026-12-30, from a peer review
