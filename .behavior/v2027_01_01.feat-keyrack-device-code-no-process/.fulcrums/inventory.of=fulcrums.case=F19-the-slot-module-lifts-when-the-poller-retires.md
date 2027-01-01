# F19 — the slot key and dir guard: lift a shared slot module here, or when the poller retires

## .the fork

the device dao takes its slot key and its `0700` dir guard from the poller's dao
(`daoAwsSsoLoginInflight.getOnePaths`, `findsertDir`). the two flows share one slot per sso session.

- **(a) lift a shared slot module now**: both daos import it; the poller dao loses two exports
- **(b) lift it when the poller retires**: the device dao keeps its import until then

## .taken

(b).

- the shared key is the point: one slot per session, whichever flow takes it (`[i001]`). one home
  for the key keeps it one; a lift moves that home, it does not add a second
- the lift touches every caller of the poller dao's two exports and its tests, outside the files this
  change owns; a rename across files is a change of its own
- the poller retires once the browser flow moves off it; that change deletes the poller dao, and
  the lift then is a move of two functions with no caller left to repoint

## .rework

clean. a new module, two moved functions, and the imports repointed.

## .confidence

80%.

## .where

`src/access/daos/daoAwsSsoDeviceLogin/index.ts`, `src/access/daos/daoAwsSsoLoginInflight/index.ts`.

## .verdict

ruled (b), by the shepherd: the best guess stands. caught as a dream:
`dreams/v2027_01_01.refactor.lift-the-sso-login-slot-module.md`.
