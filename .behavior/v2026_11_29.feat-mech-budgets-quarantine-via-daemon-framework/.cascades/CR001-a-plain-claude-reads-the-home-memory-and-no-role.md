---
from: self
repo: ehmpathy/rhachet
task: null
---
# on main, a plain claude reads the home CLAUDE.md, and no ambient role

this is main's, since #633 met #770. ci never runs the two suites that show it, so no one saw. found on route
`v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`, as it ran the real-brain suites with main in it. this route changes none of the files at
fault.

**where**

- `src/domain.operations/enroll/getClaudeMdExcludesList.ts`: the list of #770 leaves out `<repo>/.claude/CLAUDE.md`, and no longer leaves out the home one
- a plain `claude -p` at a repo root answers with the home file's codeword. requirement 29 says that it never does:
  `brain-config.grove-vs-repo.realbrain` case5
- it gets none of the ambient roles: `brain-dir-boot.journey` t1, t1.1, t1.3, t8.1. F22 of route `v2026_10_15.fix-split-layout-local-settings-arrow` chose
  that, and left the last word to the wisher
- the test brain `rhachet-brains-test` writes a hook's `timeout` as `{ seconds }`, where the real supplier writes a number. claude 2.1.358 refuses such a
  settings file whole, so `brain-config.grove-vs-repo.realbrain` case6 proves naught

**why not here**: whether a plain claude gets the roles is the wisher's call, on a route of its own

**the shape of the repair**

- the wisher rules F22. then the list, or those four tests, follow
- the home globs are back in the list, by requirement 29
- the test brain writes the number of seconds, and each snapshot of it is taken anew
