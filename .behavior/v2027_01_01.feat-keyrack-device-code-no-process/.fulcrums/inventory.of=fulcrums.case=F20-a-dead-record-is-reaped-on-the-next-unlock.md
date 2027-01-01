# F20 — a dead record's client secret: reap it on relock too, or on the next unlock alone

## .the fork

a device record whose code expired with no re-run still sits in the slot, with its client id and
client secret, until a later unlock of that session reads it and drops it.

- **(a) reap it on relock too**: `keyrack relock` walks the slots and drops each dead record
- **(b) the next unlock alone**: a dead record goes the next time any unlock reads the slot

## .taken

(b).

- a dead record's secret redeems naught: its device code expired, and aws refuses it; the client
  registration alone grants no access to any account, since a token needs an approved code
- it lives only in this user's own `0700` dir, at `0600`, the same place the token file it would
  have produced lives, for as long as that token would
- relock clears the daemon's keys; a walk of the sso slots from it adds a second reaper of the same
  files, and two reapers of one file are two writers the claim protocol must then order

## .rework

clean. one walk from relock, over the slot dir, through `delRecordIfFound`.

## .confidence

80%.

## .where

`delAwsSsoLoginInflightIfEnded.ts`, the relock command.

## .verdict

ruled (b), by the shepherd: the best guess stands.
