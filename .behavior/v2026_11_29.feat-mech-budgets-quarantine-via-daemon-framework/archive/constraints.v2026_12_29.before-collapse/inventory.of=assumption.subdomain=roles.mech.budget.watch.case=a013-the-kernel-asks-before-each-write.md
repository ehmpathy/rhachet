# a013 — the kernel asks before each write

## .claim

on the hosts of `a001`, a process may, with no root, have the kernel offer each of its write calls to a
helper before the call lands (seccomp user notification). every descendant inherits that, a detached
one included. once the helper is gone, each such call fails; none lands uncounted.

## .evidence

- `rhx mech.disk.size.probe`, 2026-12-28, kernel 6.8, x86-64: `dd`, `cp`, `cat`, node, many files, a
  detached child, a sparse file, `fallocate`, mmap, and a file deleted while open were each refused at
  the cap; git, sqlite, and `sed -i` under it passed
- `seccomp_unotify(2)`: with the helper's file descriptor closed, the call fails with `ENOSYS`

## .strength

strong for kernel 5.19 and later on x86-64; arm64 not probed; the faster wake needs 6.6

## .blast radius

a mech with `iron.disk.size` or `iron.disk.rate` could write past its cap, unseen

## .on break

surfaced: `rhx init` tries one capped write, and where it lands past the cap skips each entry that carries a disk key,
the kernel named, and exits 0; the stop names each skipped entry

## .known gaps

- a program that installs a listener of its own inside the run (a sandbox) cannot: one per process tree
- a process outside the run that writes on its behalf: as in `a012`

## .review-by

2027-06-28, or once arm64 is probed
