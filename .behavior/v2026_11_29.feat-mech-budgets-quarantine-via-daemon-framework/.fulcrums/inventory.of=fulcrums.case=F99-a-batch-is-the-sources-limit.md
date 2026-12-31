# F99 — a batch is the source's `--limit`

- **amended by F182**: a run of many is split however it went wrong, by its own exit too, and spends no try

- **fork**: how a sock asks for many events in one run. (a) `batch: true`; (b) `--limit <n>` in its `source`
- **taken**: (b), ruled by the wisher (S122):

  ```ts
  source: 'rhx get sock://quarantine.hits --output echo --limit 1000',
  ```

- **why**: the source already says what the skill reads. how many events it reads is part of that, and the command
  already has the flag
- **best-guessed within it**

  | point | guess | why |
  |---|---|---|
  | `--limit <n>` in a `source` | one run takes up to `n` events owed a run, oldest first, one per line on stdin | the same lines the command prints |
  | no `--limit` | one event per run | one bad event then costs one run |
  | `--output echo` by hand, no `--limit` | prints one event too, the latest | the command and the run agree |
  | a run never waits to fill its limit | it takes what is there, one event included | a lone event is not late |
  | a run of many that is cancelled | its events are tried again one at a time | the one bad event is quarantined alone; the rest run |
  | other flags in a `source` | refused: `--exid`, `--kind`, `--for-tree`, `--for-clone` | `filter` picks kinds; the sender says whom an event is for |

- **rework**: clean — no sock exists yet
- **confidence**: 95% for the flag; 80% for the table
- **where**: `RoleTrigg`; `g007`; the sock catalog; `case=17`, `case=18`; the timeline view
- **supersedes**: F60's `batch: true`; F94's refusal of `--limit`
- **verdict**: ruled 2026-12-29 (S122); the table best-guessed
