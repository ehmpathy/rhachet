# a007 — a small local write lands whole

## .claim

on the local filesystems under the repo tree and the user's home, a replace of a small file lands whole or not at all,
and a small append lands whole, never interleaved with another writer's.

## .evidence

posix `rename(2)`; linux local filesystems (ext4, btrfs, xfs) for appends under `PIPE_BUF`

## .strength

strong on a local disk; weak on a network mount

## .blast radius

a torn quarantine record, or an interleaved mech ledger record

## .on break

absorbed: a quarantine record that cannot be read counts as quarantined (`[i009]`); a ledger record
that cannot be read is passed over by every reader, and one that is whole behind a cut one is read. no reader counts those it passed over

## .review-by

2027-05-30
