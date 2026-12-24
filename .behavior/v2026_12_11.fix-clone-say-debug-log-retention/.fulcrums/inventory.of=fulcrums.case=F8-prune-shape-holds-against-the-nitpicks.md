# F8 — the prune keeps one shape

- **the fork** — six peer nitpicks on the prune: (a) rename `getCloneSayDebugLogDayCutoff` to `getOne…`; (b) split the dir-listing and `asErrorMessage` into leaves; (c) allowlist errnos and rethrow the rest in the prune's catches; (d) trace nothing to stderr in `--output json`; (e) name the retention window in the `--debug` notice or help; (f) a `.keep` escape hatch
- **taken** — hold each; the cheap, safe ones are fixed (remedy hint on both trace lines, the writer's own try, `at` refusal, the extra clamps)
- **why**
  - (a) the sibling `getCloneSayDebugLogPath` is the same derivation shape and is bare `get*`; a lone rename splits the pair
  - (b) each half of the op is under ten lines and its only effect is the unlink loop; a lister leaf adds a file and no reuse
  - (c) both catches trace loudly, and the writer's try now catches and traces anything the prune lets through, so nothing is silent at either level; a non-fs defect still reaches a human on stderr
  - (d) the writer's own fault line already rides the same sink in the same mode; the prune adds a line of the same kind on the same rare path, so a json consumer already meets it
  - (e) the happy path prints naught new by design; a notice on every `--debug` success would move locked snapshots to document a delete no caller asked about
  - (f) the keep-a-day-by-rename note sits in both docblocks and the vision; a flag is new surface the wish did not ask for
- **rework** — clean for each: a rename, a leaf, a catch edit, one flag-free line of output
- **confidence** — 78%: (d) and (e) are the two a wisher may weigh the other way
- **where** — `delCloneSayDebugLogsExpired.ts`, `getCloneSayDebugLogDayCutoff.ts`, `getCloneSayDebugLogPath.ts`
- **verdict** — open
