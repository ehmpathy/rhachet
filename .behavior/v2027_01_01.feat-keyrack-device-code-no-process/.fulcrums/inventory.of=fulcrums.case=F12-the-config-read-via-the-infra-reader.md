# F12 — the aws config read: the infra reader, or a new communicator

## .the fork

`invokeAwsSsoDeviceLogin` reads the aws config to find the sso session of the profile.

- **(a) the infra reader**: `getFileContentOrNull({ path })`, then the pure cast
  `asAwsSsoDeviceLoginSession({ configContent, profileName })`
- **(b) a new communicator**, e.g. `getOneAwsSsoConfigContent`, that wraps the same read

## .taken

(a).

- `getFileContentOrNull` already is a named communicator at the i/o grain; a wrapper of it would
  add a name and no behavior
- the decode lives in the named transformer, so the orchestrator line reads what, never how
- `getAwsSsoProfileConfig` resolves a profile for the browser flow and returns no session block; the
  device flow needs the session's start url and region, which that reader does not carry
- the token mtime read, the other raw i/o the review named, is now a dao method
  (`daoAwsSsoTokenCache.getOneWrittenAt`)

## .rework

clean. one call site.

## .confidence

80%.

## .where

`invokeAwsSsoDeviceLogin.ts`.

## .verdict

ruled (a), by the shepherd: the best guess stands.
