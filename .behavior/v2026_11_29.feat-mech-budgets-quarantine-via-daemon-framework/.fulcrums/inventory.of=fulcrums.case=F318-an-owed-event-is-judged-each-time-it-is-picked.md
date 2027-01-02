---
rework: clean
revoke: two-way
---
# F318 — an owed event is judged each time it is picked

- **fork**: an event is judged by its entry's filter as it lands. it may wait after that: for a next try, for room, for an entry to come back into view. an author edits the filter meanwhile, and an init installs the new one. is the old answer still good?
  - (a) yes: an event is judged once. a word tells one that never was from one that was (F316)
  - (b) judge again only what the init's plan calls `rewrite: filter`
  - (c) no: judge each owed event as it is picked, by the filter that is installed then
- **taken**: (c). `setMechSockEventsJudged` does it, under the recipient's lock, for all a pair owes
  - it fits: it is run, with the tries and the last run it had
  - it doesn't: that run is taken out, and with its last one the event, as one that was `filtered`. it is no `failed`, and no one is told
  - its entry is out of view: left as it is, `unseen`, no try spent. so the word `unjudged` is gone
  - an `--again` of a failed event that no filter wants any more: exit 2, with the `del`
- **why not (a)**: an author narrows a filter because the skill can't take those events. the init that installs it wakes the sock, so the skill would get one of them at once
- **why not (b)**: one more place that has to know of it, beside the one for an entry that is back in view. a pick is where both meet
- **what it costs**: a filter is matched once more per event per pick: a few string compares, in a process that is there already
- **the rung**: eliminate. one judge in place of two, and one word less
- **supersedes**: F316 · **amends**: F266, F276, F293, F313
- **confidence**: 95%
- **where**: blueprint, contracts 7, 12, 16, 19, codepath d; `[i018]`, `[i019]`
- **verdict**: best-guessed 2026-12-30, from a peer review
