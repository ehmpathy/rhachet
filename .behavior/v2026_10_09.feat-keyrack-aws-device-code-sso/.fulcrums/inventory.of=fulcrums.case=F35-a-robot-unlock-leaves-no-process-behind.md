# F35 — a robot's unlock keeps one poller, which ends by aws's own bound

**the fork:** (a) a robot's unlock leaves one `aws sso login` poller behind, which receives the token once the sponsor approves · (b) keyrack runs the oidc device flow itself, keeps the device code on disk, exits, and the re-run asks `CreateToken` once; no process waits.

**taken:** (a), the aws cli alone, with no wrapper.

**why the poller stays:** (b) is not the same behavior. a device code dies ten minutes after it is issued. with the poller, an approval inside those ten minutes is kept, whenever the re-run comes. with (b), a re-run past ten minutes finds a dead code and the sponsor approves again, and keyrack must write the aws cli's private token cache by hand. the poller is one per login, never one per caller: a re-run or a peer reuses the live one via the in-flight record.

**why it ends by itself:** the aws cli v2 bounds both of its flows.
- device code: the poll stops on `ExpiredTokenException`, once the code dies (`_poll_for_token`, `botocore/utils.py`)
- browser: the callback wait stops after ten minutes (`_OVERALL_TIMEOUT = 60 * 10`, `awscli/customizations/sso/utils.py`)

so a keyrack wrapper would add a second process and owns no bound the cli lacks. the integration case for an expired code (case34) already covers the end.

**rework:** clean — the poller-free path stays possible later (tracked in #979); no caller depends on the choice.

**confidence 90%:** the two bounds are read from the aws cli v2 source.

**where:** pr #917 review, the poller thread.

**verdict:** ruled: the poller stays, the aws cli alone; #979 tracks the poller-free path.
