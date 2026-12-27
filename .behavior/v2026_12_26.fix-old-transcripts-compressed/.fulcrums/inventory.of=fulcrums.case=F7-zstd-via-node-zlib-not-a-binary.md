# F7 — zstd via node's zlib, not a binary

- **the fork**: shell out to the `zstd` binary, or use node's built-in `zlib.zstdCompressSync` / `zstdDecompressSync`
- **taken**: node's zlib. the pinned v22.21.0 has both functions, so a host with no `zstd` binary never meets the down-dependency refusal. it prevents the error rather than reports it (`rule.prefer.prevent-over-correct`)
- **rework**: clean. one module swaps for one shell call
- **confidence**: 80%. two items are unverified: the first 22.x release that ships it (`engines` reads `>=22.0.0`), and whether its frames read the same as the zstd cli's (q10)
- **where**: `1.vision.yield.md` `.the contract, sketched` invariants; `.the outputs` down-dependency sample
- **verdict**: open
