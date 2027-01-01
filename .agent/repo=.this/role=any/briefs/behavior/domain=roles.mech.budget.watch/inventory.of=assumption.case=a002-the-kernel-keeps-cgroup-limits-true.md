# a002 — the kernel keeps cgroup limits and accounts true

## .claim

for a cgroup v2 node, the kernel kills past `memory.max`, refuses a fork past `pids.max`, limits the
rate at `cpu.max`, reports cpu use in `cpu.stat` and peak memory in `memory.peak`, ends every member
on `cgroup.kill`, and keeps a process in its node across `setsid`, `nohup`, `disown`, and `&`. a
limit on a parent node limits the sum of its children.

## .evidence

- `gate.start.integration.test.ts`, `gate.sums`, `gate.life`, on the real kernel in each run: `memory.max`, `pids.max`, `cpu.max`,
  and `cgroup.kill` on a `setsid` child do as claimed; a limit on a parent ends a process in its child
- `setMechKeeperStrikes.integration.test.ts`: a slice's count of kills outlives the process that it counts
- kernel docs, `Documentation/admin-guide/cgroup-v2.rst`

## .strength

strong: each claim is tested, on ubuntu 24.04 (kernel 6.8, systemd 255). medium on 22.04, where no test runs

## .blast radius

a limit the kernel failed to keep would let an invocation past its budget unseen

## .on break

surfaced: the gate's integration tests (`gate.start`, `gate.sums`, `gate.life`, `gate.keeper`) hang each limit on the real kernel, so one
that breaks a claim turns the suite red before a release

## .review-by

2027-05-30, or on a kernel major upgrade
