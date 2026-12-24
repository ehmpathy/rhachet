# F6 — the result field is `deleted: string[]`, not `pruned: number`

- **the fork** — match the nearest prune peer (`delBootCacheLeadsStale` → `{ pruned: number }`), or return the removed paths
- **taken** — `{ deleted: string[] }`
- **why** — the vision's contract names the path list; the integration clamp asserts the exact removed set, so a wrong delete is nameable. a count would hide which day went
- **rework** — clean: rename the field and swap two assertions for `.length`
- **confidence** — 80%: the repo has no rule on prune result shapes
- **where** — `delCloneSayDebugLogsExpired.ts`
- **verdict** — open
