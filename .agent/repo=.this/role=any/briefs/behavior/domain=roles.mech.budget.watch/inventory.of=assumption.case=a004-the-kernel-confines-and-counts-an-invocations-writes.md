# a004 — the kernel confines and counts an invocation's writes

## .claim

on the hosts of `a001`, with no root, a process may:

- **confine** its writes: give up the right to write outside the dirs it names (landlock)
- **count** them: have the kernel offer each write to a helper before it lands (seccomp user notification). once the
  helper is gone, each such write fails; none lands uncounted

every descendant inherits both, a detached one included, and none can win them back.

## .evidence

- `gate.disk.integration.test.ts`, on the real kernel in each run: a write outside the named dir is denied. `dd`, `cp`, node, many files, a
  detached child, a file with a hole, `fallocate`, and a file deleted while open are each refused at the limit; git and `sed -i` under it pass
- measured by hand, 2026-12-28, kernel 6.8: an append, a truncate, a remove, and a move outside were denied as well; the fence took under 0.1 ms per start;
  a write by mmap was refused at the limit, and sqlite passed under it

## .strength

strong for kernel 6.2 and later on x86-64. ubuntu 22.04 on its stock 5.15 kernel fails it. arm64 is not probed

## .blast radius

a skill with a disk key could write past its limit, or outside its dir, unseen

## .on break

surfaced: rhachet tries one limited write per box. where it lands past the limit, the skill runs without its disk limits, its
record names them as not kept, and the stop names the kernel and the fix once per turn. its other limits still bind

## .known gaps

- a process outside the invocation that writes for it (a docker daemon, a systemd unit) is neither confined nor counted (`a006`)
- a program that installs a listener of its own inside the invocation (a sandbox) cannot: one per process tree

## .review-by

2027-06-28, or once arm64 is probed
