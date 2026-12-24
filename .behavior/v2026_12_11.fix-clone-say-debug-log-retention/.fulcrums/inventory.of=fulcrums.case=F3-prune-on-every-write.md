# F3 — prune on every write

- **the fork** — prune on every debug write, or only on the first write of a day (when the day
  file does not yet exist)
- **taken** — every write
- **why** — the prune is idempotent and costs one listdir of a dir that holds ≤ ~4 files after the
  first run. a "first write of day" branch exists only to skip safe work, and it would leave an
  upgraded worktree that already wrote today with its backlog until tomorrow
  (`rule.require.fewer-paths-via-idempotency`)
- **rework** — clean: one `existsSync` guard
- **confidence** — 92%
- **where** — `writeCloneSayDebugLog`
- **verdict** — open
