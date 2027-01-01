---
rework: clean
revoke: two-way
---
# F006 — say the dropped side, while a merge or a rebase is mid-flight

- **the fork**: let `-merge` drop the other side's guards until the init, unsaid; or say it once per event while the merge is mid-flight; or let the rebase skill say it at its stop (ehmpathy/rhachet-roles-ehmpathy#1975)
- **taken**: the dispatcher says it. "a guard is never lost in silence" is a bound of this wish, and the dispatcher is the one part every clone meets; the rebase skill is not the only way to merge
- **rework**: clean. one file test and one line of stderr
- **revoke**: two-way
- **confidence**: 70%. the line fires on every event of a long rebase, which may read as noise; the unmerged check is a git call, so it must run only while the file test says a merge is mid-flight, or every event pays a fork
- **where**: `1.vision.yield.md`, cure 1 · `1.vision.experience.case=6`
- **verdict**: null
