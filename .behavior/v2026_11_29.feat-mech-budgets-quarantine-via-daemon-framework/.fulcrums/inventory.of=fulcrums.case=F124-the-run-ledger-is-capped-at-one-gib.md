# F124 — the run ledger is capped at one GiB

- **fork**: how much disk the box's one run ledger may use (F84 guessed `'MiB 256'`). (a) `'GiB 1'`; (b) `'MiB 256'`;
  (c) a cap per worktree
- **taken**: (a)
- **why**: a record is about 600 bytes (`case=1`). one Bash call runs ten hooks in this repo, counted from its hook
  manifest. fifty clones at 60 tool calls an hour write about 30,000 records an hour, 18 MB:

  | cap | reaches back, all fifty at work round the clock | at 8 hours a day |
  |---|---|---|
  | `'MiB 256'` | 15 hours | under 2 days |
  | `'GiB 1'` | 2.5 days | about a week |

  `cost` reads `P7D` by default, so (b) would answer from a part and look whole. for that same reason each read says how
  far back the ledger reaches
- **not (c)**: thirty worktrees would make thirty caps of one ledger (`[i014]`)
- **rework**: clean — one number
- **confidence**: 75%: the hook count is measured; 60 tool calls an hour is a guess
- **where**: `[i014]`, F84, F122, usecases 16 and 17 of `2.1.criteria.blackbox.yield.md`
