# F35 — a robot's unlock keeps one bounded poller

**the fork:** (a) a robot's unlock leaves one `aws sso login` poller behind, which receives the token once the sponsor approves · (b) keyrack runs the oidc device flow itself, keeps the device code on disk, exits, and the re-run asks `CreateToken` once; no process waits.

**taken:** (a), with a bound keyrack owns: a supervisor stops the poller at the code's ten-minute life, so it ends by itself.

**why:** (b) is not the same behavior. a device code dies ten minutes after it is issued. with the poller, an approval inside those ten minutes is kept, whenever the re-run comes. with (b), a re-run past the ten minutes finds a dead code, and the sponsor must approve again. (b) must also write the aws cli's private token cache by hand. the poller costs one process per login, never one per caller (a re-run or a peer reuses the live one), for at most ten minutes.

**rework:** clean — the poller-free path stays possible later; no caller depends on the supervisor.

**confidence 90%:** the ten-minute code life is aws's documented device authorization `expiresIn`; the lost approval follows from it.

**where:** pr #917 review, the poller thread.

**verdict:** the shepherd set the test (is the approval lost?); it is, so the poller stays.
