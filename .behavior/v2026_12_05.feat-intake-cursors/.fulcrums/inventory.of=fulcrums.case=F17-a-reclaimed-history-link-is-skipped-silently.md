# F17 — a reclaimed history link is skipped with no stderr line

- **fork.** the vision (case 8 [t2]) says the capture skips a broken `history/` link "with one stderr line"
  - (a) print one line per broken link at every stop
  - (b) skip it silently, and amend the vision
- **taken.** (b). a reclaimed link stays broken for the life of the clone, so (a) prints the same defect on every stop: a report that reads the same each run and names no fix a human can run. that is the defective default `rule.forbid.defective-defaults` forbids. the unread bytes are gone with the brain cli's reclaim, which no capture can undo, so there is naught to act on
- **rework.** clean: one transformer and one line in the stop would add the report back, if a once-only form is ever wanted
- **confidence.** 80%, since the wisher approved the vision text that asked for the line
- **where.** `1.vision.experience.case=8…md` [t2], `1.vision.experience.case=_.md`, stop integration [case7b]
- **verdict.** open. this overturns a line of the approved vision, so the PR body names it in its pushback footnote
