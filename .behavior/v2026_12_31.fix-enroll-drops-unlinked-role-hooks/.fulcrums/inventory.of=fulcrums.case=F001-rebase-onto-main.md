---
rework: clean
revoke: two-way
---
# F001 · rebase onto origin/main, drop the 3 declapract commits

- the fork: this branch was cut from `beav/feat-declapract-upgrade` @ `3260f9db`; its 3 commits are that branch's, and it is 43 commits behind `origin/main`. keep them, or rebase onto `origin/main` without them
- taken: rebase onto `origin/main`, without them. the fix touches code that exists only on main (the dispatch manifest), and a pr of one nano fix should carry no other branch's work
- rework: clean — a rebase, before any code of this route lands
- revoke: two-way — a local branch, not yet pushed
- confidence: 85%. low because the wisher may have cut it there on purpose
- where: before 5.1
- verdict: null
