---
rework: clean
revoke: two-way
---

# F404: what an init tells of mechs

- **the fork**: an init syncs the mechs of every repo, and most repos have no cron and no sock. what does it print there?
- **taken**: no line at all where there is naught to tell. else one tree: each trigg that changed, by its address; a count of those that didn't; then what was left out, what this box can't do, and each fault
- **also taken**:
  - each step of the sync is caught alone. a flaw of ours in one is printed whole on stderr, the rest is done, and the exit code is as it was
  - `--mechs crons,-socks` touches both, one back and one out. a word it doesn't know is refused before the first write, since a typed flag may be
  - a clone's process counts as alive only where it is no more than an hour younger than the clone's record. a pid is used again after a reboot, and a dead clone would else keep its crons for good
- **weighed**: a head on every init, as the vision's samples have it. each `npm install` replays an init, so each would print it
- **its limit**: a clock set forward by more than an hour while a clone with no socket runs has that clone read as gone
- **confidence**: 89%
- **where**: `src/domain.operations/mech/sync/`, `src/domain.operations/clone/isCloneProcessLive.ts`
- **verdict**: null
