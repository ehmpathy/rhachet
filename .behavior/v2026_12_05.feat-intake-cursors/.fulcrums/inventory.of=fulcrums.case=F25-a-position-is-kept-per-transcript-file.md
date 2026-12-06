# F25 — a position is kept per episode file

- **fork.** what a position is keyed by
  - (a) per series (the clone's whole exchange)
  - (b) per episode file (claude's `<exid>.jsonl`, one per `history/` link)
- **taken.** (b). a byte offset keys only one file. a compaction or a resume starts a fresh `.jsonl` (`isTranscriptWithinSpawnWindow.test.ts:56-58`), and the repo names one history link per episode (`getCloneHistoryDir.ts:6-7`, `getAllCloneEpisodes`), so the file is the episode and the event body's `episode` field names it exactly
- **rework.** clean: a rename of one field
- **confidence.** 90%: the fresh-file claim is the repo's record, not a probe of this release of claude
- **where.** `g002`; `1.vision.yield.md` § how a user would describe it
- **verdict.** open
