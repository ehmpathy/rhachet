---
disputes: ergo-snapshot-visual-blemishes/i001/blocker.6
rework: clean
revoke: two-way
confidence: 70%
verdict: null
---
# F492: the dispatcher's tail is glued to every notice

- **the fork:** in `init.mechs.faults.acceptance.test.ts.snap`, the `🪝 brain.hooks.dispatch Stop blocked by the notices of rhachet` line follows the tree of a stop notice with no blank line. a reviewer asks for one.
  (a) print a blank line before that tail; (b) keep it, as the dispatcher prints it after the stderr of every rule
- **taken:** (b). the tail is the dispatcher's own (`bin/hooks.dispatch/merge.sh` builds the `blocked by` line). in the dispatcher's own snapshots it follows the stderr of each rule with no blank: `hooks.dispatch.acceptance.test.ts.snap` at lines 27 to 31, 62 to 63, 89 to 91, 147 to 150. the text of our notice ends on its last branch, as each notice of the box does
- **why not (a):** a blank line before that tail is a change of the dispatcher's format, for each rule of each repo, and a resnap of the dispatcher's suites. it is no blemish of the init's stop text, which is one tree with one head
- reachable: yes. each refused stop
- rational: no. a change of the dispatcher to mend the look of one suite is of more reach than the blemish
- relevant: no. the tail is not ours to format in a notice
- baseless: no. checked `init.mechs.faults.acceptance.test.ts.snap` (the tail at lines 88, 97, 180, glued to the last branch), `hooks.dispatch.acceptance.test.ts.snap` (the lines above, all glued), and `bin/hooks.dispatch/merge.sh` (the `blocked by` line at line 60)
- reckless: no. if it is wanted, it is one change in the dispatcher (a blank before the tail), and a resnap
- orphaned: no. none, the change is one place, and is named
- **a like case, repaired:** blocker.13 of the enroll part (blocks of `enroll.focus` run together) was ours: the lines of `asRoleBootsSkippedLines` are printed by `invokeEnroll.ts` (line 788) with a blank line after them. a different site from this one, so not conceded. if the two are read as one concern, this fulcrum has no dispute
- **confidence:** 70%. the dispatcher's format is uniform, and the reviewer may want the blank in our text, ahead of the tail
- **where:** `bin/hooks.dispatch/merge.sh`, `blackbox/cli/__snapshots__/init.mechs.faults.acceptance.test.ts.snap`, `blackbox/cli/__snapshots__/hooks.dispatch.acceptance.test.ts.snap`
- **verdict:** null
