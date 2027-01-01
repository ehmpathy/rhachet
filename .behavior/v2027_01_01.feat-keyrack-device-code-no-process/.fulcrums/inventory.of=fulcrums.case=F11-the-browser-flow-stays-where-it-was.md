# F11 — the browser flow: extract it to its own op here, or leave it where it was

## .the fork

#979 moves the device-code flow out of `invokeAwsSsoLogin` into `invokeAwsSsoDeviceLogin`. the
browser flow, out of #979's scope, still sits inline in the dispatcher.

- **(a) leave the browser flow** as it was; the dispatcher picks a flow, then delegates the device
  one and runs the browser one
- **(b) extract `invokeAwsSsoBrowserLogin`** in this pr, so both arms delegate

## .taken

(a).

- the wish puts the browser flow out of scope: its link comes back to a listener on the same box, so
  a process must live there, and #979 changes none of it
- an extraction moves code this pr does not otherwise touch, and its review would read as a change
  of the browser path

## .rework

clean. the extraction is a move of one block into one new file, in its own pr.

## .confidence

85%.

## .where

`src/domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin.ts`.

## .verdict

ruled (a), by the shepherd: the best guess stands.
