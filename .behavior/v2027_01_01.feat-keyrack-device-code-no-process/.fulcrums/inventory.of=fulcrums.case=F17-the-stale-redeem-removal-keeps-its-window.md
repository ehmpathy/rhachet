# F17 — the stale redeem-claim removal: a bare unlink, or a move-then-check

## .the fork

a re-run judges a redeem claim stale by its age, then removes it.

- **(a) a bare unlink**, with the two-syscall window stated at the site
- **(b) a move to a name this process owns, then a check of its age**, as `delAtRecordPathIfKind`
  does for the record path

## .taken

(a).

- the window is narrow: the stale owner must hand its record back, and a fresh re-run must claim it,
  both between one stat and one unlink
- the loss heals: a fresh re-run whose claim goes still hands its record back when its ask ends
  (`setRedeemReturned` rewrites the redeem name, then links it), so the code lives on
- (b) has no kind to check: a fresh redeem claim and a stale one have the same shape, and only
  their age differs, which a moved file's ctime no longer tells

## .rework

clean. one dao method.

## .confidence

80%.

## .where

`genAwsSsoDeviceLogin.ts` (`getOneStepOfClaim`), `daoAwsSsoDeviceLogin.delRedeemClaim`.

## .verdict

reversed to (b), on the l3 review (i004 r11, blocker 2). the objection to (b) above — no kind to
check — falls to a check of identity instead of kind: the reap is named by the moment the peer
judged (the claim's ctime), refuses a claim at the path whose moment differs, then moves the file
to a name it alone owns and deletes it only if its inode is the one it judged. a fresh claim taken
since the judgement stands (`[i004]`, the dao test). the owner's release and the peer's reap are now
two ops: `delRedeemClaim` and `delRedeemClaimIfStale`.

ruled (b), as reversed, by the shepherd.