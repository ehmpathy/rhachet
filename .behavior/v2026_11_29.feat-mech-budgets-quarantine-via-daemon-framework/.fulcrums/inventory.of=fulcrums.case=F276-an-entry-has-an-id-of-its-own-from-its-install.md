# F276 — an entry has an id of its own from its install on

- **amended by F318**: once an init has installed an edited filter, each event the entry owes is judged by it, one that was tried or waits for room too
- **amended by F279**: one edited and one added alike can't be told apart either; a cron's last tick is taken over
- **amended by F278**: a run may outlive its entry's id, so a cron's wake asks for one
- **fork**: F272 took the call out of an entry's key, and put its place among its skill's entries there. a place is no identity: a line added above, two lines swapped, or one taken out gives one entry's events to another. the vision's own example has two entries of one skill on one sock
  - (a) the call in the key again, and no wake serves a call that isn't installed: each edit of a call waits for an init, and then fails what waited
  - (b) refuse two entries of one skill with one filter on one address, so role, address, skill, and filter are the key. a deterministic key and no more parts; but it takes from an author what the vision grants, since "an entry is told apart by its `source` and `invoke`": two crons of one skill on one period above all
  - (c) an id drawn once, at the install, and one operation that says which declared entry each installed one is
- **taken**: (c)
  - `<entry8>` is random, so it is never another's. a number, 1, 2, …, would come back once the entry that had it is gone, and its events with it
  - `asMechEntriesPaired`: the same call; else the same filter, where no other left has it. each reader asks it: both wakes, the sync, the sight, the notice
  - an entry with its call and its filter both edited is another entry: to run what the old one owed by a call written for other events is worse than to fail it and say so
- **a filter needs an init, a call doesn't**: an older filter in a rebase, or a new one no one has installed, would read `filtered` for an event the installed entry wants, and no one would know. a call that is wrong fails loud. so an entry whose filter differs is out of view, its events are `kept`, and an init, or the checkout back, has them judged.
  a hook's matcher is the same
- **the rung**: constrain. the place goes, and with it F272's rule for a skill that shows fewer entries than its unit names. reuse has naught: systemd names units, never entries
- **what it costs**
  - two hashes and an id per entry in a unit's file
  - two crons of one skill on one period, both edited with no init between: neither ticks till one
  - a unit file that someone deletes by hand takes its ids with it: what those owed reads `entry-gone`, told, with its `--again`
- **amends**: F177, F211, F266, F272
- **rework**: clean · **revoke**: two-way
- **confidence**: 90%
- **where**: blueprint, contracts 5, 7, 8, 12, 13 and 16, codepaths d and f; usecase 9; matrix 8, 9 and 10; `[i012]`, `[i018]`
- **verdict**: best-guessed 2026-12-30, from a peer review
