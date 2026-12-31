---
rework: clean
revoke: two-way
---

# F355 — suites grow by phase, the build goes on before ci proves the runner, and the new dispatcher is swapped in by a skill

- **fork**: the blueprint gives the parts in order, and says each is tested before the next. three facts don't fit that as it stands
  - some journeys need parts that come later: `hooks.dispatch.mech` needs the `del` of part 6 and the stops of part 9. (a) move those parts earlier; (b) write each whole suite at the end; (c) open a suite in the first phase that can run any of it, and add steps as they become possible
  - the first task of parts 3 and 7 is a proof on a github runner, which needs a commit and a push, and those are the wisher's to allow. (a) stop till then; (b) go on here, and prove it once allowed
  - this repo's own hooks run the dispatcher of this very tree, and one that won't parse denies every tool. (a) edit it in place, with care; (b) write it beside, and swap it in by one call that puts the old one back unless the new one passes
- **taken**: (c), (b), (b)
- **why**
  - the suites: the order of the parts was approved, and a suite left to the end proves naught of the phases before it. what a suite still owes is in one table, so no step is lost
  - the runner: the probes ran on this box, so it has what those parts need. what a runner lacks changes a workflow, not the product
  - the swap: a lock-out is cured only by a person, and none should be needed
- **what it costs**: a suite's snapshot changes in more than one phase; a runner that can't be given a user manager is learned of later than it could be; one small skill of this repo
- **amends**: the blueprint's "what must come first": the proof on a runner is asked for first, and no longer waited on
- **confidence**: 91%: the runner is the one unknown
- **where**: `4.1.roadmap.yield.md`: "a suite grows", "what a person must give", phase 5
- **verdict**: null
