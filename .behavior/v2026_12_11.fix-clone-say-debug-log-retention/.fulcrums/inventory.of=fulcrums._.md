# inventory.of=fulcrums — v2026_12_11.fix-clone-say-debug-log-retention

| case | title | rework | status | confidence |
|---|---|---|---|---|
| F1 | ttl default = 3 days (today + 2 prior) | clean | open | 85% |
| F2 | ttl is a constant, no env override | clean | open | 80% |
| F3 | prune on every write, not first-write-of-day | clean | open | 92% |
| F4 | date a file by its name, not its mtime | clean | open | 95% |
| F5 | no one-time sweep for idle worktrees | clean | open | 75% |
| F6 | result field is `deleted: string[]`, not `pruned: number` | clean | open | 80% |
| F7 | files from the upgrade commits are the upgrade's pr to review, not this one's | clean | open | 80% |
| F8 | the prune keeps one shape | clean | open | 78% |
