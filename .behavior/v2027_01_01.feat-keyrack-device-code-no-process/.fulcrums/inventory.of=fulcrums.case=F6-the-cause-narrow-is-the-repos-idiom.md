# F6 — the cause narrow is the repo's idiom

## .the fork

the redeem op builds its unreachable error with `cause: answer.error instanceof Error ? answer.error
: undefined`. the decode-friction review (r3 nitpick.4) asks for a named helper.

- **(a) keep the idiom**: the same expression is how this repo narrows a cause, at ~25 sites
- **(b) a named helper here**: `asErrorOrUndefined({ error })` at this one site

## .taken

(a). the expression is the repo's one shape for a cause; `asCliErrorJson.test.ts` names it *"the
exact shape 19 throwers use"*, and a grep finds it in clone, keyrack, brain, and the daos. a reader
knows it at a glance, which is the test the decode rule asks. (b) at one site gives the same act two
shapes; a helper for all 25 is a sweep of code this pr does not touch.

## .rework

clean. (b) is one transformer and one call.

## .confidence

85%. a repo that adopts a shared cause helper would favor (b), at every site at once.

## .where

`src/domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin/setAwsSsoDeviceLoginRedeemed.ts`.

## .verdict

ruled (a), by the shepherd: the best guess stands.
