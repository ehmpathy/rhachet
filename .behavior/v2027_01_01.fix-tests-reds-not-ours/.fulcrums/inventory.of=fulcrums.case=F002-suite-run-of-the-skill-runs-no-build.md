---
rework: clean
revoke: two-way
---
# F002 — a suite-run of the credfree skill runs no build; known by `JEST_WORKER_ID`

**fork.** the cure sits in the skill: a run from inside a suite must not build, since the suite has its `dist/` already. how the skill is told so:
1. `JEST_WORKER_ID`, which jest sets in each worker and every child inherits. no caller changes
2. a flag `[case5]` passes (`--build skip`). only the callers who know of it are cured
3. an env var a jest setup file sets for every tier. one more file to keep in step across three configs

**taken.** 1. it covers every suite that runs the skill, today's and any later one, with no edit at the call site.

**rework, clean.** one branch in the skill, its `--help` header, its snapshot, one assert in `[case5]`.

**revoke, two-way.** a local skill of this repo; no consumer.

**confidence 85%, why low.** `JEST_WORKER_ID` is jest's to set, not ours. were jest to stop, the build would return; part b's read-only `dist/` would then fail that build loud, at its own line.

**verdict.** the wisher ruled the cure sits in the skill, and left the signal to the driver.

**where.** `.agent/repo=.this/role=any/skills/test.acceptance.credfree.sh`.
