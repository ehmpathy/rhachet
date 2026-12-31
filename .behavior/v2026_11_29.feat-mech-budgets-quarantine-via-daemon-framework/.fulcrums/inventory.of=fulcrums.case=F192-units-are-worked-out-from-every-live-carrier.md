# F192 — units are worked out from every live carrier

- **amended by F270**: with an `actors.yml`, the tree carries its `ambient:` roles alone
- **amended by**: F203, once the clone is up and again as it ends; a clone with no socket counts
- **fork**: two clones of one actor read one sock. one exits. who takes the unit away, and when?
  - (a) each clone removes at its exit what it wrote at its start: the other clone's sock goes too
  - (b) a count of readers beside each unit: a clone ended by `kill -9` never counts itself off
  - (c) init, enroll, and exit call one `syncMechUnits`, which reads who is alive now, and works out what they need
- **taken**: (c), under the repo's one lock, so an enroll and an exit at once can't undo each other
- **a cron is the worktree's**, whoever carries it: once per tick, and told of no clone. only an event is ever for one clone. so `case=17`'s review
  finds whom to wake in the feed it reads, one folder per crew
- **the rung**: reuse, of the init's own step; disown, for "whom does a cron serve", since no one asked for a cron per clone
- **rework**: clean · **revoke**: two-way
- **confidence**: 88%
- **where**: blueprint, contracts 13 and 19, codepath f; `[i012]`; `case=17` [t5]
- **verdict**: best-guessed 2026-12-30, from a peer review
