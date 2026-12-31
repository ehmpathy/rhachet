# F284 — no run starts on a fact from before a wait

- **amended by F301**: this is for a hook alone now. an event waits in no process, so each wake reads its facts fresh
- **amended by F288**: the gate keeps the place it got as all is asked anew, and lets go only where a fact has changed; and it asks afresh each minute, so a raised width is seen
- **fork**: an event may wait 10 min for room, a hook 2 s. the gate looked at the marker anew after that, and at naught else. so a lowered width, a new wall, an entry taken out, a clone that exited, were each missed
  - (a) the gate reads each of those by itself: it would have to know entries, clones, and older runs, which are its caller's
  - (b) the run is started, and its caller ends it where a fact has changed: a removed skill has begun by then
  - (c) after a wait, whoever knows a fact asks it anew. the gate starts over from its own first check; for an event it ends with `room`, no place taken, and its wake starts over from the pick, then starts a gate afresh
- **taken**: (c)
  - `--waited <ms>` carries how long it was so far: 10 min in all, however many gates that takes
  - for a hook, or a call that tries once more, the gate alone knows all there is to know, so it goes round by itself
- **the rung**: reuse. the wake's loop looks at each of these before a pick already, and the gate's first check is there too. the one add is the word `room`, since no word said "not now, ask again"
- **what it costs**: ~40 ms more for an event that waited
- **amends**: F157, F173, F185, F195, F227
- **rework**: clean · **revoke**: two-way
- **confidence**: 95%
- **where**: blueprint, contracts 8 and 19, "a place", codepaths a, b and d, the tests for width; usecase 10; matrix 2; `[i005]`, `[i012]`
- **verdict**: best-guessed 2026-12-30, from a peer review
