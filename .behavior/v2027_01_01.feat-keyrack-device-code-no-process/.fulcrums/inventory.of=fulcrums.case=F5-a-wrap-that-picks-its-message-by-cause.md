# F5 — a wrap whose message depends on its cause

## .the fork

`setAwsSsoDeviceCodeIssued` catches a fault of the two sso-oidc asks and throws a MalfunctionError.
the mechanic review (r2 nitpick.1) asks for `MalfunctionError.wrap(...)` in place of the catch.

- **(a) keep the catch**: it picks the message and the hint by the cause — *"could not be
  reached … check the network"* for an unreachable aws, *"refused … check the sso_start_url and
  sso_region"* for a refusal
- **(b) `MalfunctionError.wrap`** with one fixed message and hint for both causes

## .taken

(a). `wrap` takes its message and metadata before the call runs, so it cannot name which of the two
faults happened. under (b), a human whose network is down is told to check the profile's start url,
and the one whose start url is wrong is told to check the network. the catch keeps the cause
(`cause: error`) and rethrows a non-Error as is, so naught is hidden.

## .rework

clean. (b) is a swap of one catch for one wrap, with one message.

## .confidence

90%. a wrap that took a message per cause would favor (b).

## .where

`src/domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin/setAwsSsoDeviceLoginStarted.ts`
(`setAwsSsoDeviceCodeIssued`).

## .verdict

ruled (a), by the shepherd: the best guess stands.
