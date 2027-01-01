---
rework: clean
revoke: two-way
---
# F002 — integration mode of the skill runs no build

**fork.** three ways to stop `[case5]` from a write to `dist/`:
1. `--what integration` runs jest with no build step (parity with `npm run test:integration`, which never builds)
2. `build:ifstale` builds into a dir of its own, then lands each file by rename, so no reader sees an `@src` path
3. `[case5]` stubs `pnpm` on PATH, so no real jest runs

**taken.** 1. it removes the write at its source, keeps `[case5]` a real jest run, and lets `dist/` stay read-only (the wish's done-when). 2 still writes `dist/`, so a read-only `dist/` would refuse it. 3 drops the proof that `--testMatch` after the scope reaches jest as meant.

**rework, clean.** one branch in the skill, its `--help` header, its snapshot.

**revoke, two-way.** a local skill of this repo; no consumer.

**confidence 80%, why low.** a human who used `--what integration` on a stale `dist/` now gets a stale-dist red rather than a silent rebuild. that is the integration tier's extant contract, but it is a change to the skill.

**where.** `.agent/repo=.this/role=any/skills/test.acceptance.credfree.sh`.
