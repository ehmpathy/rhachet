# a007 — a small local write lands whole

## .claim

on the local filesystem under the repo clone, a replace of a small file lands whole or not at all,
and a small append lands whole, never interleaved with another writer's.

## .evidence

posix `rename(2)`; linux local filesystems (ext4, btrfs, xfs) for appends under `PIPE_BUF`

## .strength

strong on a local disk; weak on a network mount

## .blast radius

a torn quarantine record, or an interleaved run ledger record

## .on break

absorbed: a quarantine record that cannot be read counts as quarantined (`[i003]`); a ledger record
that cannot be read is skipped by every reader and counted in `statistics` as `unreadable`

## .review-by

2027-05-30
