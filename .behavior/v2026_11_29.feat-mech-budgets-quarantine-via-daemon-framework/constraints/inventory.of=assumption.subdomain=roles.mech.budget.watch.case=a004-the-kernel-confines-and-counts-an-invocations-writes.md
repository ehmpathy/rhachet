# a004 — the kernel confines and counts an invocation's writes

## .claim

on the hosts of `a001`, with no root, a process may:

- **confine** its writes: give up the right to write outside the dirs it names (landlock)
- **count** them: have the kernel offer each write to a helper before it lands (seccomp user notification). once the
  helper is gone, each such write fails; none lands uncounted

every descendant inherits both, a detached one included, and none can win them back.

## .evidence

- `rhx mech.disk.probe`, 2026-12-28, kernel 6.8: writes, appends, truncates, removes, and moves outside the named dir were
  each denied, from a `setsid` child too; reads, `git status`, and node were unaffected; under 0.1 ms per start
- `rhx mech.disk.size.probe`, the same day: `dd`, `cp`, node, many files, a detached child, a sparse file, `fallocate`,
  mmap, and a file deleted while open were each refused at the cap; git, sqlite, and `sed -i` under it passed

## .strength

strong for kernel 6.2 and later on x86-64. ubuntu 22.04 on its stock 5.15 kernel fails it. arm64 is not probed

## .blast radius

a skill with a disk key could write past its cap, or outside its dir, unseen

## .on break

surfaced: rhachet tries one capped write per box. where it lands past the cap, the skill runs without its disk caps, its
record names them as not kept, and the stop names the kernel and the fix once per turn. its other caps still bind

## .known gaps

- a process outside the invocation that writes for it (a docker daemon, a systemd unit) is neither confined nor counted (`a006`)
- a program that installs a listener of its own inside the invocation (a sandbox) cannot: one per process tree

## .review-by

2027-06-28, or once arm64 is probed
