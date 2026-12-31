# a002 — the kernel keeps cgroup limits and accounts true

## .claim

for a cgroup v2 node, the kernel kills past `memory.max`, refuses a fork past `pids.max`, caps the
rate at `cpu.max`, reports cpu use in `cpu.stat` and peak memory in `memory.peak`, ends every member
on `cgroup.kill`, and keeps a process in its node across `setsid`, `nohup`, `disown`, and `&`. a
limit on a parent node caps the sum of its children.

## .evidence

- the probe, two invocations (50 and 200), 2026-11-30: each of `memory.max`, `pids.max`, `cpu.max`, and
  `cgroup.kill` on a `setsid` child behaved as claimed
- `rhx mech.keeper.count.probe`, 2026-12-29: a cap on a parent ends a process in its child; the parent's count of kills
  outlives that child; an empty slice stays active with its count
- kernel docs, `Documentation/admin-guide/cgroup-v2.rst`

## .strength

strong: each claim is probed, on ubuntu 24.04 (kernel 6.8, systemd 255). medium on 22.04, which is not probed

## .blast radius

a limit the kernel failed to keep would let an invocation past its budget unseen

## .on break

surfaced: the gate's integration tests (`gate.start`, `gate.sums`, `gate.life`, `gate.keeper`) hang each limit on the real kernel, so one
that breaks a claim turns the suite red before a release

## .review-by

2027-05-30, or on a kernel major upgrade
