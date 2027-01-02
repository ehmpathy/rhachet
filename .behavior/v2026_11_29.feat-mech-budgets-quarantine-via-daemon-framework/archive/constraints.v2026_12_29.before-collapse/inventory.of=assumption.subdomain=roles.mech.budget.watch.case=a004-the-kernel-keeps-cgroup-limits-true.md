# a004 — the kernel keeps cgroup limits and accounts true

## .claim

for a cgroup v2 node, the kernel kills past `memory.max`, refuses a fork past `pids.max`, caps the
rate at `cpu.max`, reports cpu use in `cpu.stat` and peak memory in `memory.peak`, ends every member
on `cgroup.kill`, and keeps a process in its node across `setsid`, `nohup`, `disown`, and `&`. a
limit on a parent node caps the sum of its children.

## .evidence

- the probe, two runs (50 and 200), 2026-11-30: each of `memory.max`, `pids.max`, `cpu.max`, and
  `cgroup.kill` on a `setsid` child behaved as claimed
- kernel docs, `Documentation/admin-guide/cgroup-v2.rst`

## .strength

strong for the limits probed; medium for the parent-sum and `cgroup.max.descendants` claims, read
from the docs and not yet probed

## .blast radius

a limit the kernel failed to keep would let a run past its budget unseen

## .on break

surfaced: the probe runs in the acceptance suite, so a kernel or distro that breaks a claim turns
the suite red before a release

## .review-by

2027-05-30, or on a kernel major upgrade
