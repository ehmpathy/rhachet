# F01: bun as a runtime dependency

- **the fork**: (a) `bun` in `dependencies`, pinned exact, so every consumer holds the runtime the `.jsc` was built for · (b) no bun dependency; use a bun on PATH when present, else jit · (c) a `--target=node` bundle, no bun at all
- **taken**: (a)
- **why**: (c) measured 174–181ms vs 141ms, fails the latency gate. (b) regresses every box without bun to the jit path and lets a PATH bun of another version read a stale `.jsc`. (a) costs ~100M once per bun version per box, store-shared (nlink=84 here)
- **rework**: clean — one `package.json` line, one resolve branch in `bin/run.bun`
- **confidence**: 85% — the cold-box cost is now known: ~384M once per bun version (pnpm installs all four linux-x64 variants; they declare no `libc`), against ~246M saved per rhachet version after the first. every ehmpathy box measured already holds bun 1.3.5, so it pays ~0
- **where**: `package.json` `dependencies`; `bin/run.bun`
- **verdict**: —
