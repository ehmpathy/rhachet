# F12: "under about 20M" reads as what the bytecode artifacts add

## .the fork

- (a) the bar covers the whole package a release adds: `bin/` + `dist/` + the rest
- (b) the bar covers what the bytecode artifacts add: `bin/`'s bundles, the part #936 names

## .taken: (b), with the whole-package figure stated beside it

- measured: `bin/` ships 20,531,119 B (~19.6MiB). `dist/` is ~30.1MB (`tree --du -s`, less its dir blocks), ~8.2MB of it source-map files
- the whole package is ~50.6MB after; v1.55.2's unpacked size is 259,023,444 B (`npm view rhachet@1.55.2 dist.unpackedSize`), so a release adds ~80% less, not ~94%
- (a) cannot be met in a nano pr: with every `dist/` source-map file cut the package is still ~42MB, and `dist/**/*.d.ts` is the sdk's types
- `dist/` was in every release before the `.bc` pair, and #936 names the pair, not `dist/`

## .rework: clean

no code reads the reading. under (a), the next lever is a `files` exclusion of `dist/`'s source-map files (~8.2MB), with a stack-trace cost to consumers who run `--enable-source-maps`.

## .confidence: 70%

it reads the wish's number in its narrower sense; the commander should confirm it.

## .where

`1.vision.yield.md` size lines · the pr body · `publish.files.acceptance.test.ts` (gates `bin/`)

## .verdict

ruled from the wish text: *"one release adds under about 20M to an install"*. the bar is what a release ADDS, so `dist/` counts only by what this pr adds to it.

- `bin/`: 20,531,119 B, all of it new in place of the `.bc` pair
- `dist/`: this pr adds `loadBrainTokenCounter.{js,d.ts,js.map}` = 4,525 B, plus a few lines in `getOneBrainTokenCounter` (`git diff --stat origin/main -- src`: 4 files, +37 −4)
- ⇒ a release adds ~20.54MB ≈ 19.6MiB, under 20MiB (20,971,520 B). the whole-package ~50.6MB is the total, not the delta
