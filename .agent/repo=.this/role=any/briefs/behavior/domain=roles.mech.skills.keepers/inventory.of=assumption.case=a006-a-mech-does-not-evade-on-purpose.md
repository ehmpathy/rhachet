# a006 — a mech does not evade on purpose

## .claim

no mech's author writes code whose purpose is to escape the watch: no process moves itself or a
child out of its invocation, and no invocation calls a scheduler (`crontab`, `at`, `batch`, `systemd-run`,
`systemctl --user enable|start`) by absolute path. a call by its command name on `PATH` is refused, with a cron as
the fix, and no key allows one.

## .evidence

- the user owns the delegated tree, so any of its processes may move a pid into another node. no
  skill's author does so by accident, but a tool of the box may: one moves each jest run into a slice
  for tests (seen 2026-12-31). that is no evasion, and it is found (F385), as long as what was moved
  is a child, however deep, of the invocation's first process
- a skill calls a tool by name unless it was written to dodge one; these are the schedulers an
  ubuntu box ships for an unprivileged user

## .strength

weak as a fact, strong as a norm: each escape takes a line of code written for that purpose

## .blast radius

an escaped process, or a job scheduled by absolute path, lives on outside every budget and every
orphan check, the same harm as a hand-built daemon

## .on break

accepted, out of scope: the budgets keep a conformed mech true (`[i010]`); no detection is built for
deliberate evasion.
- the hole is real: `rhx mech.cgroup.ns.probe` (2026-11-30) moved an invocation's process into a peer node
  with one write
- the one structural cure, a cgroup namespace per invocation, needs root: the probe read
  `apparmor_restrict_unprivileged_userns = 1`, and `unshare --user` was refused its user id file.
  to remove that gate takes a root apparmor profile, which reopens a kernel surface ubuntu closed on
  purpose

## .review-by

2027-05-30, or the first time a conformed mech is seen to escape by accident in a way that F385 doesn't find: one
that leaves its parent and moves, both between two looks
