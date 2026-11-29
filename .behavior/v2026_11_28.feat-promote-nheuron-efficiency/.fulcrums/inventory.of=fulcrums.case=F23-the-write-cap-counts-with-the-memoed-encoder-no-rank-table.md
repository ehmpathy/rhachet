# F23 — the write cap counts with the memo'd encoder; no rank table, no snapshot sidecar

## .the fork
- (a) count the boot a write leaves with rhachet's extant token counter (`getOneBrainTokenCounter`,
  memo'd by payload), via an overlay of the proposed bytes on the boot's own render
- (b) port nheuron's by-pieces tokenizer and its on-disk rank table (`calcBrainTokensByPieces`,
  `getOneBrainTokenRankTable`), plus a per-role snapshot and sidecar, so a warm check counts only the
  pieces the edit moved

## .taken
(a). one counter, one render: the check measures with the exact code the stop sweep and `rhx cost` use,
so the write and the stop can never disagree on a count. the overlay reaches four read boundaries (the
spec, the walk, the glob, the say read) as a context, in place of nheuron's patch of `fs` and module
exports (`withSwaps`).

the cost, measured in `boot.cap.write.acceptance` (2026-11-29, this box): a write that the encoder must
count takes 1.23–1.33s; an orphan or dropped-entry refusal, which counts naught, ~250ms; a write to any
other path 85ms, all of it the spawn and bash, with no node fork. the vision's warm bound of 150 ms is
not met for a counted write.

## .rework
clean. the counter is one call inside `genBootCapVerdictOfWrite`; a by-pieces counter can replace it
behind the same verdict, with no change to the hook, the refusal, or the tests' contract.

## .confidence
70%. correct by construction, but slower than the vision asked; the commander may want the 150 ms bound
in this pr.

## .where
- `src/domain.operations/boot/genBootCapVerdictOfWrite.ts`
- `src/contract/cli/invokeBootCapCheck.ts`
- `.dream/v2026_11_29.feat.boot-cap-write-meets-the-warm-bound.md` (the followup)

## .verdict
open — commander's call
