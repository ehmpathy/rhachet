---
disputes: mech-test-intent/i001/blocker.1
rework: clean
revoke: two-way
---

# F361 — the reader of a call comes forward to phase 1, and a cut path segment says it is cut

- **the fork:** the roadmap has `asCallOfInvoke` in phase 5, and the parser that skips an entry by it in phase 1. and a path segment past 200 bytes ends in a hash, with no word on how a reader tells it from a whole one
- **taken:**
  1. `asCallOfInvoke` is written in phase 1, and `asRunTargetFromArgs` moves from `src/contract/cli/` to `src/domain.operations/invoke/` with it. whether the skill it names exists is still asked where the skills are at hand, never by the parser
  2. a cut segment is its first 183 bytes, a `~`, and 16 hex of fnv-1a over the uri. no whole segment ever has a bare `~`, so one that has it is a cut one, and `asUriOfPathSegment` says null for it
- **why:** a parser that let a pipe through would be mended four phases later, with each of its tests. and a cut segment read back as if whole would name a skill that isn't there
- **what it costs:** phase 5 is one file smaller, phase 1 one bigger
- **confidence:** 95%
- **where:** `src/domain.operations/invoke/asCallOfInvoke.ts`, `src/infra/filesystem/asPathSegmentOfUri.ts`; roadmap phases 1 and 5
- **verdict:** null
