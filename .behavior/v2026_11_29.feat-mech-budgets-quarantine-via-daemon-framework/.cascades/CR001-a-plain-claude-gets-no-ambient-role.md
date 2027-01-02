---
from: self
repo: ehmpathy/rhachet
task: null
---
# on main, a plain claude at a repo root gets no ambient role, and a test still expects it

the list of #770 leaves out every `.claude/CLAUDE.md`, since an enrolled clone gets its boot in the system prompt. #633 writes that list into the repo's own
settings, which a plain `claude` reads too. so a plain `claude` no longer loads the repo's boot, though #633 set out to give it the ambient roles.

ci never runs the suite that shows it, so no one saw. found on route `v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`, which changes none of
that code.

**where**

- `src/domain.operations/enroll/getClaudeMdExcludesList.ts`, by way of `setRepoActorClaudeMdExcludes.ts`
- F22 of route `v2026_10_15.fix-split-layout-local-settings-arrow` chose it at 70%, and left the last word to the wisher
- `brain-dir-boot.journey` t1, t1.1, t1.3, and t8.1 expect the ambient roles

**why not here**: whether a plain claude gets the roles is the wisher's call. the test and the code each follow from it

**the shape of the repair**

- the wisher rules F22
- the roles are wanted: a list of its own for the repo's settings, with no repo door in it, and care that a clone of the repo's actor doesn't boot twice
- they are not: those four asserts say so, and the requirement is written down
