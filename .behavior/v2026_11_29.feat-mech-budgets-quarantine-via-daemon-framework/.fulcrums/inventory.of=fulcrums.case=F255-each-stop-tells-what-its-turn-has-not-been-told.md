# F255 — each stop tells what its turn has not been told

- **amended by F299**: a quarantine set by hand is told once per clone, so its line outlasts the turn, and a boot writes that file too
- **amended by F268**: a clone's own stop alone writes that file
- **amended by F264**: each line lasts as long as its fact, and a retry that fails is told once more a turn
- **amended by F257**: no time is in that file, only the kind and what it is about
- **fork**: a turn's first stop told all, and a later one told strikes alone. so a clone that mends a cron's typo as the stop said goes idle with that cron not installed, and no one says so. the same for an event that fails, a run that hangs, or a fault its own edit made, in a turn
  that runs for hours on a route
  - (a) print "then run `rhx init`" with the fault, and leave the rest
  - (b) (a), and each later stop tells what is new since
  - (c) each stop tells all there is: a quarantine set by hand would loop a clone for good
- **taken**: (b)
  - each fault that kept a trigg out ends with "then run `rhx init`", so one refusal has the whole cure
  - each stop runs `mech notices`. a turn's first tells every notice; a later one, those its turn was not told
  - what a turn was told is one small file per clone in the runtime dir, a line per notice: its kind, what it is about, and when that began. for events, when the oldest of them did, so an outage that fails one more each minute is told once, and one that an `--again` ran and that failed
    once more is told again
  - so each fact refuses one stop per turn at most, and no stop can loop
  - that file can't be read or written: a later stop tells strikes alone, as before
- **the rung**: (a) is disown, and cures the first case by itself. it can't cure what comes up after it, so (b) is an add: no file there is says what a turn was told
- **what it costs**: some 40 ms at each stop, where only the first had it
- **amends**: F181, F217, F238, F240, F248
- **rework**: clean · **revoke**: two-way
- **confidence**: 90%
- **where**: blueprint, contract 16, codepath b; usecases 9, 14; `[i020]`
- **verdict**: best-guessed 2026-12-30, from a peer review
