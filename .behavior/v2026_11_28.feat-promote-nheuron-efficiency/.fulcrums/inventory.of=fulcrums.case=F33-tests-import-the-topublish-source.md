# F33 — a test reads the in-repo supplier through its `_topublish` source entry

## .the fork
- **source entry**: `@src/_topublish/rhachet-brains-anthropic/src`, as the repo's other supplier tests do
- **package entry**: the installed `rhachet-brains-anthropic` package

## .taken
source entry. `asHookDispatchEventsOfAdapter.test.ts` checks the hook moments of the adapter this repo builds and publishes from `_topublish`; the installed package is a lagged release of the same code (0.4.3, which declares no `hookMoments`). the entry it imports is that package's own public `src` index, not a file inside it. the repo's peer suites import it the same way.

## .rework
clean: one import line.

## .confidence
80%.

## .where
`src/domain.operations/brains/dispatch/asHookDispatchEventsOfAdapter.test.ts`

## .verdict
open.
