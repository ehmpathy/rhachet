# i003 — no secret outlives its login

## .statement

the device code and the client secret of a login exist on disk only while that login lives, only in this user's own private dir, and never in any output.
once the login ends — approved, declined, expired, forgotten by aws, or too late to keep — no copy of either is left, save one a killed run left, which goes on the next run of that session.

## .cases

| case | what is true |
|---|---|
| baseline | an approved login leaves the token and no device code nor client secret of its own |
| boundary | a declined, expired, or forgotten code: its secret is gone before the fresh code is shown |
| boundary | the token write fails: the approval is spent, and its secret is gone |
| boundary | a run is killed mid-ask: its secret is gone once its claim is stale |
| boundary | a run is killed mid-removal or mid-write, with a copy of the slot under its own name: the next run sweeps every copy older than the claim bound |
| boundary | a session never run again: a dead code or a killed run's copy stays in this user's `0700` dir until that session runs again; no other user can read it; the code is dead within ten minutes, and the client secret, good until its registration ends, can start a login of its own client but redeem no approval of the sponsor's |
| boundary | a fault of the start: no half login is left |
| boundary | an error, a log line, or a prompt: no device code, client secret, nor token in it |

## .why

a device code is a bearer credential until it expires: whoever reads it can redeem the sponsor's approval as their own. a client secret left behind outlives the login it served and widens what a leak can reach.

## .governs

- the device login of an sso session
- its client registration
