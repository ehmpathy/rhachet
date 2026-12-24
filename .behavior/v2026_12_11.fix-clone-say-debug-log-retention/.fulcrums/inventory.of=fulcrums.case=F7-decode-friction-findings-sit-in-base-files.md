# F7 — files from the upgrade commits are the upgrade's pr to review, not this one's

- **the fork** — grade the files the branch carries from the declapract upgrade (`src/.test/**`, jest and husky config, `.github/**`, `.route/v2026_11_18.declapract.upgrade/**`, `src/domain.operations/weave/**`) in this change, or hold them to the upgrade's own pr
- **taken** — hold them to the upgrade's own pr, a dedicated pr: a mass of generated and template-owned files, a re-shape of test glue that ripples across every suite, and it carries its own route
- **why** — the reviewer's scope is `since-main`, and the branch carries the upgrade commits beside this change. none of those files is in `git status` here, and none touches the debug log prune. a refactor of test-setup glue, or of shouted comments in a husky script, would ride a retention fix and fail CLEAN (it ripples to files the wish never named)
- **rework** — clean: the upgrade's pr takes each finding as a task; nothing here depends on it
- **confidence** — 80%: the doubt is whether the wisher wants the upgrade's files held to this bar before this pr
- **where** — the nine lanes' `.report.md` partitions `test`, `config`, `github`, `husky`, `route`, `provision`, `daos`, and the weave files in `domain.operations`
- **verdict** — open
