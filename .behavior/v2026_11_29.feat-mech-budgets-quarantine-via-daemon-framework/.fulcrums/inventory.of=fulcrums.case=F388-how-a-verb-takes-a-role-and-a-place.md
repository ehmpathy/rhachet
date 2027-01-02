---
rework: clean
revoke: two-way
---

# F388: how a verb takes a role and a place

- **the fork:** each `mech` verb takes `--role`, and reads one worktree or all. what of a role that two repos ship, and of a call from outside any repo?
- **taken:** `--role` takes a bare name where one linked repo has it, or `<repo>/<role>`. two that fit: exit 2, and both are named. none: exit 2, with the nearest names. with `--scope grove` a whole one is taken as it is, since that role may be linked elsewhere alone. outside a repo with no `--scope`: exit 2, and the hint names `--scope grove`. with no runtime dir the quarantine verbs work from the markers on disk, as the refusal does, with their lock beside the markers; only the keepers verbs exit 2 and name `loginctl enable-linger`. the reports work.
- **weighed:** to pick one of two roles by itself would show the wrong one half of the time. to fall back to the whole box outside a repo would answer another question than was asked.
- **confidence:** 93%
- **where:** `asRoleRefOfFlag`, `withMechVerb`, `genContextMechVerb`
- **verdict:** null
