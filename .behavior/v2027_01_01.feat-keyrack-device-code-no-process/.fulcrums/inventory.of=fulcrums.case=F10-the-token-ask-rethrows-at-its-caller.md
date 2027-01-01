# F10 — the token ask: rethrow an unknown answer in its catch, or at its caller

## .the fork

`getOneDeviceTokenAnswer` catches every error of the `CreateToken` ask and hands it back. its caller
casts it by kind and rethrows what it does not know.

- **(a) the caller rethrows**: the catch keeps the error; the caller returns the record to the slot,
  then throws the unknown answer
- **(b) the catch rethrows**: the allowlist lives in the catch itself

## .taken

(a).

- the caller owns the redeem claim, which has the client secret in it. before any throw it must put
  the record back in the slot; a throw from the catch would skip that and leave the claim, secret
  and all, until the stale bound clears it
- no error is hidden: an answer the cast does not know is thrown, as aws threw it
  (`invokeAwsSsoDeviceLogin.integration.test.ts` [case31])

## .rework

clean. (b) would need the caller's return-to-slot in a `finally`, in one file.

## .confidence

85%.

## .where

`setAwsSsoDeviceLoginRedeemed.ts`.

## .verdict

ruled (a), by the shepherd: the best guess stands.
