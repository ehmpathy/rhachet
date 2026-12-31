# F307 — a wake that finds its pair taken leaves its word

- **amended by F313**: the lock is tried before any `why` is read, so a `room` round marks a taken pair whatever its `why` says
- **fork**: a new event's wake that found the pair's lock taken left no mark, since the wake at work looks for new events anyway. a wake sent for room (F301) doesn't: it looks at those that wait for room alone. so an event set as such a wake is at work had no one to run it till the next one
  - (a) a `room` wake takes events that no run has had, too. the new one is served; one that failed before, and that a new event would have had tried again, isn't
  - (b) one rule for all three lines: the wake that comes leaves a mark by its own word, and whoever has the lock does that word's round
- **taken**: (b)
  - three words, the widest first: `ask`, all it is owed, once more too; `event`, all that no run of this wake had; `room`, those of them that wait for room
  - whoever gets the lock takes the marks away first, and does the widest round of its own word and theirs. whoever lets go looks for marks, and where one is there tries the lock again
  - so the marks are only ever taken by who has the lock, and none can fall between two wakes
- **the rung**: constrain. two marks with a rule each, and an event with none, are one rule
- **what it costs**: an empty file per event that comes as its pair is at work, gone at the next round
- **amends**: F234, F301
- **rework**: clean · **revoke**: two-way
- **confidence**: 94%
- **where**: blueprint, contracts 12 and 19, codepath d, `asMechSockPairNext`; usecase 10; `[i018]`
- **verdict**: best-guessed 2026-12-30, from a peer review
