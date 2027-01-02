---
rework: clean
revoke: two-way
---

# F349 — a worktree's quarantine lives in the worktree

- **fork**: where is a quarantine of one worktree kept? (a) under `~/.rhachet/quarantine/`, with the worktree's path in it; (b) in the worktree, below `.agent/.cache/`
- **taken**: (b). one of the whole grove, by `--scope grove`, stays under `~/.rhachet/quarantine/`
- **why**: a worktree is made and deleted by the day. what it leaves elsewhere adds up till some init sweeps it; what is in it goes with it, by whoever deletes it
- **settled with it**:
  - the path has no worktree in it any more, so it is shorter, and a moved worktree keeps its quarantines
  - `~/.rhachet/quarantine/trees/<tree8>` is a link to each worktree that had one, so `--scope grove` still lists them all. it is made before the marker, and a dead one is taken away by whoever meets it
  - a worktree's snooze of the grove's own is in that worktree too
  - an init sweeps no worktree's markers
- **what it costs**: `git clean -fdx` there lifts its quarantines, one set by hand among them, with no recorded lift. a skill that strikes had stopped runs again under its budget, and strikes out anew; whoever wants one to outlive that sets it with `--scope grove`. a deleted worktree's lift isn't on record either
- **amends**: F120, F122, F300, F317
- **confidence**: 94%: the place ruled; the links best-guessed
- **where**: blueprint, contract 10; `[i009]`; vision, point 5; criteria, usecase of the quarantine
- **verdict**: ruled 2026-12-30
