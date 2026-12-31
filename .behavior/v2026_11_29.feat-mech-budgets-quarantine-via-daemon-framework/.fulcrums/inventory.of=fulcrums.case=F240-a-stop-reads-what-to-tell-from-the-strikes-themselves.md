# F240 — a stop reads what to tell from the strikes themselves

- **amended by F255**: each stop runs `mech notices`, a mark there or not
- **amended by F248**: a stop looks for the mark once its own hooks are done
- **amended by F249**: a plain hook's strike has no command for its words
- **fork**: F238 has a file per strike, with its text. five points of one review were about those files: they pile up in a worktree that no one visits, the third strike takes its own word away in the midst of a turn, a text told hours later
  says "2 of 3 in 1h", and a hook on tool calls can break three times before any stop
  - (a) patch each: an age, a cap, a file for the quarantine too, a time in the text
  - (b) keep one small mark per skill and trigg, with no text in it, and read what it says from what it is about: the strikes, or the quarantine
- **taken**: (b)
  - as a strike lands on a hook, a cron, or a sock, or as a kill lands in a keeper's box, `setMechStrike` leaves one mark, `struck.<skill>.<trigg8>.<run>`, under the lock it has. it takes the pair's older mark away, and carries over which runs that
    one had not told. so there is one mark per pair, at most
  - a stop of any kind that finds a mark starts `mech notices`. it says each strike of those runs that is still in the `.strikes` file: which key, when, how long ago, and the command that prints that run's words. one that a newer strike has left behind, out of the
    window counts for naught, and is not told
  - **the third strike leaves a mark too**. where a quarantine is there, the stop tells that, with its strikes, in the words of the first kind. so the next stop tells it, a turn's first or not
- **a hook that runs on each tool call** may break three times with no stop in between. then the first word of it is the quarantine, at the end of that same turn. the promise is now what can be kept: **no turn ends with a hook's strike, or its
  quarantine, untold**
  - to tell it at the next tool call, by a hook's `additionalContext`, was weighed. it is one more way for a word to reach a clone, on the event that runs most, for a hook that was cancelled on time each time
- **the rung**: eliminate, of the text in F238's files
- **amends**: F238; usecases 8 and 14; `case=5`
- **rework**: clean · **revoke**: two-way
- **confidence**: 91%
- **where**: blueprint, contract 16, codepaths b and c
- **verdict**: best-guessed 2026-12-30, from a peer review
