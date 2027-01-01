---
rework: dirty
revoke: two-way
---
# F004 — land after 987, into its `rules.sh`

- **the fork**: change main's single `bin/hooks.dispatch.sh` now, or write the dispatcher cures into 987's split layout (`bin/hooks.dispatch/rules.sh`) and land after it
- **taken**: after 987. it moves the mark check and the gone-role loop; a change to main's file would conflict with every part of them
- **rework**: dirty. if 987 stalls, cures 2–4 must be ported back to the single file
- **revoke**: two-way
- **confidence**: 70%. 987 says it is not to be merged yet; cure 1 and the settings rewrite do not touch the dispatcher and can land alone, first
- **where**: `1.vision.yield.md`, open questions
- **verdict**: null
