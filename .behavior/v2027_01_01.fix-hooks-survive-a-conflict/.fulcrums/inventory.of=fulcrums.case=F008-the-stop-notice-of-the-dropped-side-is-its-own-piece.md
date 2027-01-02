---
rework: clean
revoke: two-way
---
# F008 — the Stop notice of a dropped side is built after the cures, not inside them

- **the fork**: build the F006 Stop notice (a `-merge` dropped a side that may have added a guard) inside this stone, or ship the cures first and build the notice as the next piece
- **taken**: ship the cures first. the notice needs a new Stop-time read of the manifest against the linked roles, and a told-once mark; no such read exists today. the cures stand alone: a `-merge` leaves a valid file, and `npx rhx init --hooks` rewrites it from the roles, so a dropped guard returns at the next init
- **why**: the cures are proven (done-when test, acceptance 192 of 192). the notice is a new surface with its own design (where the once-mark lives, what the read costs at each Stop), and it should not ride in with the cures unreviewed
- **rework**: clean. the notice adds one Stop rule and one mark file; no cure changes
- **revoke**: two-way
- **confidence**: 60%. the wisher ruled F006 as a Stop line refused once; whether it ships in this pull or the next is the open part
- **where**: `1.vision.yield.md` F006 · `1.vision.experience.case=7` · `5.1.execution.from_vision.yield.md` owed list
- **verdict**: open
