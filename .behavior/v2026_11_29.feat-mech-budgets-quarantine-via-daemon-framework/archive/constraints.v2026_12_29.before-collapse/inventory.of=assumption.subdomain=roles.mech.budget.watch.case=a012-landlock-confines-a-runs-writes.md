# a012 — landlock confines a run's writes

## .claim

on the hosts of `a001`, a process may, with no root, give up the right to write outside the dirs it
names; every descendant inherits that, a detached one included, and none can win it back.

## .evidence

`rhx mech.disk.probe`, 2026-12-28, kernel 6.8, landlock abi 4: writes, appends, truncates, removes,
and moves outside the named dir were each denied, from a `setsid` child too; reads, `git status`, and
`node` were unaffected; the cost was under 0.1 ms per start.

## .strength

strong for kernel 6.2 and later (abi 3 adds truncate); absent before it, so ubuntu 22.04 on its stock
5.15 kernel fails the claim

## .blast radius

a mech with `iron.disk.size` could write outside its dir, where no byte is counted

## .on break

surfaced: `rhx init` reads the landlock abi, and where it is below 3 skips each entry that carries `iron.disk.size`,
the kernel named, and exits 0; the stop names each skipped entry. a declared cap never runs unenforced and silent

## .known gaps

- a process outside the run that writes on its behalf (a docker daemon, a systemd unit) is not
  confined; deliberate evasion is out of scope (`a006`)

## .review-by

2027-06-28, or when `a001`'s oldest supported ubuntu changes
