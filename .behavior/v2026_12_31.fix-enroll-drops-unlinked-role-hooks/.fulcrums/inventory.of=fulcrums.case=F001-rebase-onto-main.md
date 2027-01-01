---
rework: clean
revoke: two-way
---
# F001 · put the branch on origin/main, with none of #901's commits

- the fork: this branch was cut from `beav/feat-declapract-upgrade` @ `3260f9db` (the branch of #901), 43 commits behind `origin/main`. keep those 3 commits, or put the work on `origin/main` without them
- taken: `origin/main`, without them. the fix touches code that exists only on main (the dispatch manifest), and a pr of one nano fix carries no other branch's work
- rework: clean — done before any code of this route
- revoke: two-way
- confidence: 85% at the guess; ruled since
- where: before 5.1
- verdict: ruled by the director — #901 is cancelled; the pull must not carry it. done via `rhx git.branch.cutover begin --from @main --into beav/fix-enroll-drops-unlinked-role-hooks-v2`, base `0e5d07de`. the 3 commits stay on the old branch
