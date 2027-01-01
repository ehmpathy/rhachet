# F2 — register a fresh client per login, or reuse the one in the token file

## .the fork

- **(a) a fresh `RegisterClient` per login.** the first run of each login registers a client, and
  the token file it writes carries that registration, as the aws cli writes it
- **(b) reuse the registration in the token file.** the first run reads the session's token file;
  where its `clientId`, `clientSecret`, and `registrationExpiresAt` are still good, it skips
  `RegisterClient`. this is what botocore does (`SSOTokenFetcher._registration`, its own cache file)

## .taken

(a), a fresh registration per login.

- a login runs at most a few times a day per session, so one more unsigned call per login costs
  little, and aws documents no quota on `RegisterClient`
- (b) adds a read of a file keyrack does not own, a cast of it, and a path for a registration aws
  refuses though its `registrationExpiresAt` says it lives; (a) has no such path, so the
  `unregistered` outcome stays a rare, loud fault

## .rework

clean. the registration is one call before `StartDeviceAuthorization`; (b) puts a read of the token
file and a cast in front of it, and moves no contract, record, or output line.

## .confidence

90%. a box that logs in far more often than a human approves, or a quota aws does not document,
would favor (b).

## .where

`invokeAwsSsoDeviceLogin` — the start of a fresh login.

## .verdict

open — best guess (a), for review at the end of the route.
