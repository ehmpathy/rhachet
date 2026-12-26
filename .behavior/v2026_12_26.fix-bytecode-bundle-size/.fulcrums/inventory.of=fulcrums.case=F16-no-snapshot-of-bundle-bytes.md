# F16: no snapshot of the per-file bundle bytes

## .the fork

- (a) snapshot each bundle file's byte count, so every growth shows as a diff
- (b) assert the packed `bin/` under 20MiB, and on a fail name each file's bytes and the two levers

## .taken: (b)

- the bytes move on almost every `src/` change, so (a) turns each pr into a resnap that reviewers learn to wave through
- (b) breaks only at the bar, and its message carries the per-file bytes and the fix
- headroom is ~440K; a release that crosses it meets a loud test, not a silent one

## .rework: clean

one snapshot in `publish.files.acceptance.test.ts`.

## .confidence: 80%

the cost of a surprise at the bar is one release, paused until a lever is pulled.

## .where

`blackbox/cli/publish.files.acceptance.test.ts`

## .verdict

best-guessed.
