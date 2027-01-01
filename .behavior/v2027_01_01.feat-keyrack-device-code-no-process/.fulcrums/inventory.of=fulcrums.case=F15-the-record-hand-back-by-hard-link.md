# F15 — the record hand-back: a hard link alone, or a fallback for a dir that refuses links

## .the fork

`setRedeemReturned` and `delAtRecordPathIfKind` put a record back with `linkSync`, which fails if
the record path is taken, so a peer's fresh claim stands.

- **(a) the link alone**: a link fault other than `EEXIST` surfaces as thrown
- **(b) a fallback** that rewrites the record when the path reads empty, or keeps the spent file

## .taken

(a).

- the dir is the poller's own: `$XDG_RUNTIME_DIR` (a tmpfs) or `/tmp`, at `0700`; both take hard
  links. `protected_hardlinks` only bars a link to a file this user does not own, and the record is
  this user's own
- (b)'s read-then-write is the race the link exists to close: a peer may claim the empty path
  between the read and the write
- a login lost on a dir that refuses links fails loud, and the next run starts a fresh code, so no
  wrong token can land

## .rework

clean. two dao methods.

## .confidence

80%.

## .where

`daoAwsSsoDeviceLogin/index.ts`.

## .verdict

ruled (a), by the shepherd: the best guess stands.
