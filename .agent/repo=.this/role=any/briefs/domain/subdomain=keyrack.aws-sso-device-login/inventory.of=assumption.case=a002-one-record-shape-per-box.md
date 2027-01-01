# a002 — one record shape per box

## .claim

every keyrack that runs a device login for one sso session on one box writes and reads the same record shape; the record carries no version of its own.

## .about

the rhachet versions installed on one box — ours, but of a release we do not pin

## .why not converted

a version field converts it only for versions that carry the field; every release before it stays on the assumption. the record lives ten minutes at most, so a mixed box is a short window, not a body of files to migrate.

## .evidence

| evidence | strength | source |
|---|---|---|
| the record is read by one parse (`isAwsSsoDeviceLogin`); a file it rejects reads as a bare claim, never as a record | our code | `daoAwsSsoDeviceLogin` `getOneAt` |
| a bare claim is reaped once past the claim bound (60s), with the secret in it | a test of ours | the dao case that cites `[i004]` |
| one repo pins one rhachet; two versions meet only across repos on one box, in one session, within ten minutes | the usage | the repo's own `package.json` pin |

## .blast radius

a run of another release meets a record it cannot parse: it reads a claim, waits up to the claim bound, reaps it, and starts a fresh code. the human sees a second code and approves again; no secret leaks (`i003`), and no token is lost.

## .on break

| break | required response |
|---|---|
| a release changes the record shape | absorbed: the peer of the other release reaps and starts fresh, one extra code at most |
| a release changes the shape so the old parse still accepts it, with a field of another sense | surfaced: the release that changes the shape adds a version field and a test with the prior shape |

## .feeds

- `i001-one-code-per-session-per-box` — one shape is what lets every peer see the one code
- `i004-a-claim-is-cleared-only-once-stale` — the path a foreign record takes out of the slot

## .review by

2027-07-01
