# a001 — the host is ubuntu, with cgroup v2

## .claim

every box that runs a rhachet mech is ubuntu linux, with `/proc` mounted and cgroup v2 unified,
its `cpu`, `memory`, and `pids` controllers delegated to the user. no other host is supported.

## .evidence

- the wisher's scope for this behavior: ubuntu only (S11)
- the commander's box, measured 2026-11-30: kernel `6.8.0-146-generic`; `cgroup.controllers` and
  `cgroup.subtree_control` of `user@1001.service` both read `cpu memory pids`

## .strength

strong: a declared scope, and ubuntu's default since 21.10

## .blast radius

on another host no run can be placed under a budget, so each run there has no limit

## .on break

surfaced: on a host without cgroup v2 or without the three delegated controllers, a run goes on without limits. its
record says `unwatched`, one stderr line names the cause (`ubuntu with cgroup v2`, and the absent controller) and the
fix, and the stop names it once per turn. its hooks run as ever. a quarantine marker still refuses, since a quarantine
needs no cgroup. the enroll and the boot never block: `rhx init`, `rhx enroll`, and the brain's boot exit 0
(`rule.forbid.blocks-on-enrollment`)

## .review-by

2027-05-30, or the first time a seat runs on another host
