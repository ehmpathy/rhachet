---
disputes: enroll-impl-behavior-intent/i006/nitpick.4
confidence: 85%
verdict: null
rework: clean
revoke: two-way
---
# an unknown env config of npm is in no snapshot

the reviewer could not run npm, and says an npm child may warn on the unknown env `npm_config_minimum_release_age`, which a snapshot that captures npm stderr would show.

- reachable: no. the suites of CI ran green with the env set, through every push of this pull, with the snapshots of the upgrade suite in place; a warn in a captured stream would have turned a snapshot red. the masks of the upgrade suite cover install output only
- rational: no. a repo that sets the env for pnpm is a common shape, and npm prints an unknown env config warn only for a key it flags
- relevant: no. the only npm child in the suites is the fallback install of the upgrade, and its output is masked as install output
- baseless: no. the CI runs were read to the end after each push
- reckless: no. a snapshot drift shows as a red suite at once, and the fix is a mask
- orphaned: no. none, a concern that rests on an unrun command is answered by the runs that are in CI
