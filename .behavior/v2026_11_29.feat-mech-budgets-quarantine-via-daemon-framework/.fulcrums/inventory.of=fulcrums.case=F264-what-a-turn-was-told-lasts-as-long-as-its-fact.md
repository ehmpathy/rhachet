# F264 — what a turn was told lasts exactly as long as its fact

- **amended by F268**: an `--again` or a `del` leaves a mark that the stop reads; the stop alone changes its file
- **fork**: F257 took each figure out of what a notice is about. four loose ends were left
  - a fault is known by its place, and a line added above it moves that place: told anew for the same fault
  - on a busy sock some event is always `kept`, so the line of a wait that was cured never goes, and a second wait in that turn is not told
  - a `del` leaves the line of a failed event, so one that fails before the next stop is not told
  - an `--again` always takes the line out, so a clone that does what its stop prints, with the cause not cured, is stopped again each time
- **taken**
  - a fault is its file, its `at`, and its `what`, never its `line`; an entry in `at` goes by its source and call, never by its place in the list. a file that won't parse is known by its name alone
  - the line of a wait stays while an event of that pair is still `kept` past `sockRoomWait`
  - a `del` that leaves the pair no failed event takes its line out
  - an `--again` takes it out once a turn. a second retry that fails is told at the next turn. and each notice of a failed event says to cure the cause first
- **what is left as it is**: a fact that ended and came back with no stop in between reads as the same one, and the next turn tells it
- **the rung**: constrain. to have `--again` leave the line be is less still, but then a clone that cured the wrong cause goes idle with no word of it
- **amends**: F171, F255, F257
- **rework**: clean · **revoke**: two-way
- **confidence**: 91%
- **where**: blueprint, contracts 5 and 16, codepath d; usecase 14; `case=18` [t5]
- **verdict**: best-guessed 2026-12-30, from two peer reviews
