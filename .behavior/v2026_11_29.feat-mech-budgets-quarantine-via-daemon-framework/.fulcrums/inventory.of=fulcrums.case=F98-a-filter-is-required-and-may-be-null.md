# F98 — a `filter` is required, and may be `null`

- **fork**: how an author says "every event". (a) leave `filter` out; (b) write `filter: null`
- **taken**: (b), ruled by the wisher (S119). a `filter` left out is refused where authored, with both choices
  named
- **why**: left out, a filter forgotten and a filter not wanted look the same. each event a filter turns away is a
  run that never starts, so the question is worth one line
- **best-guessed within it**

  | point | guess | why |
  |---|---|---|
  | a cron and a keep | no `filter`; one that has it is refused | a tick and a call have no kinds to pick from |
  | an older hook with no filter | read as `null`, never refused | published roles still enroll |

- **rework**: clean
- **confidence**: 95% for the rule; 90% for the table
- **where**: `RoleTrigg`; `g001`, `g007`, `[i015]`; the hook and sock catalogs; each hook and sock sample
- **verdict**: ruled 2026-12-29 (S119); the table best-guessed
