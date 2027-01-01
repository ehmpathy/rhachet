# F16 — a lost hand-back whose slot has no record: show the last code known, or none

## .the fork

a redeem that was not approved hands its record back; a peer wrote the record path first, and the
slot now has no record (a bare claim, a redeem claim, or naught).

- **(a) the last code known**: this caller's record, still unexpired
- **(b) no code**: a result that renders no prompt and leaves the next pass to read the slot

## .taken

(a).

- the window is two syscalls wide; the slot is read right on the very next run
- the record is one this caller just asked aws about, and aws said not yet approved, so the code
  was alive at that ask; an approval of it is redeemed by whoever has the record next
- (b) adds a status every caller of the redeem must handle, for a window no human can reach on
  purpose

## .rework

clean. one branch, and one result kind.

## .confidence

75%.

## .where

`setAwsSsoDeviceLoginRedeemed.ts`.

## .verdict

reversed to (b), on the l3 review (i004 r11, minor 2): a slot with no record may be one a peer
emptied by a redeem, so the last code known may name a dead code. the redeem now returns no
record, and the caller reads the slot again at once; the added status costs one branch, in the one
caller that owns the login policy.

ruled (b), as reversed, by the shepherd.