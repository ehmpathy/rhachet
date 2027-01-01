# F21 — the device claims: moves of the record itself, or markers apart from it

## .the fork

a start or a redeem claims the slot by a move of the record file, so the lock and the secret's home
are one file. the l3 review traced four rare races from it: a peer's start claim displaced, a live
code lost with a killed redeem owner, an empty slot for an instant per start, and a dead owner's
claim that blocks for 60s.

- **(a) markers now**: exclusive-create `start` and `redeem` markers with a nonce and a pid; the
  record file only ever has a whole record
- **(b) markers in a change of their own**: this change keeps the move-based claims, with the races
  recorded, and the redesign lands with its own tests

## .taken

(b).

- each race ends in a second code and a wait; none leaks a secret (`[i003]`) or writes a token wrong
- the redesign reshapes every dao operation and the slot's file layout, which every device test
  pins; it is a change of its own, with its own review
- the wish asks that no process wait for the approval; the claims are how peers share one code, and
  they already do so safely in every common path

## .rework

clean. the dao's surface stays `findsertClaim`, `setRecord`, `findsertRedeemClaim`,
`setRedeemReturned`, `delClaim`, `delRedeemClaim`, `delRecord`; only their files change.

## .confidence

75%. a human who hits ctrl-c mid-ask and then waits 60s may judge the race worth this change.

## .where

`src/access/daos/daoAwsSsoDeviceLogin/index.ts`.

## .verdict

ruled (b), by the shepherd: the best guess stands. caught as a dream:
`dreams/v2027_01_01.fix.device-login-claims-as-markers-apart-from-the-record.md`.
