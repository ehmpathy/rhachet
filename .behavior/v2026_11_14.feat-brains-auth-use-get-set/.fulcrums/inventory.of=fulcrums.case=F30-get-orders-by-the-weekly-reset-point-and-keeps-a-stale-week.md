# F30 — `get` orders accounts by the weekly reset's point in the week, and keeps a dead account's week row

## .the fork

- order:
  - A. by the weekly reset's weekday and clock time, ties by email; no known reset last
  - B. by soonest reset (a countdown), which the pool reads anyway
  - C. grove first, then parked in keyrack order (the poc)
- a dead account's week:
  - A. kept from the last read that answered, tagged `stale <date>`; needs a durable per-user read log
  - B. dropped; the row reads only its status

## .taken

order A: a point in the week holds still across reads, so the human learns the table once; B
reshuffles every read, and the pool sorts the json itself. C puts holder in place of order, and the
holder is already marked per row.

week A: a dead token must not hide when the week resets, which is the very fact a human needs to
decide whether to re-`set` it. the log costs one more per-user file under `~/.rhachet/storage/`.

## .rework — clean

a sort key, and one optional row.

## .confidence — 75%

the read log is new storage, and it records usage per account per read; its retention is undecided.

## .where

`1.vision.yield.md` → what `get` shows, per account
