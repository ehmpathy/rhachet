# F02: resolve the pinned bun where its postinstall was blocked

- **the fork**: (a) exec `bun/bin/bun.exe` only; fall to jit when it is not the real binary · (b) also probe `@oven/bun-<os>-<arch>[-musl][-baseline]/bin/bun` beside the bun package, then jit · (c) declare `onlyBuiltDependencies` advice to consumers
- **taken**: (b)
- **why**: today the `.bc` embeds its own runtime, so a box with bun's postinstall blocked still runs the fast path. under (a) that box falls to jit — slower than today, which breaks the latency requirement for exactly the boxes pnpm 10 produces by default (an `onlyBuiltDependencies` allowlist binds only the root project, never a dependency's own). (b) keeps the fast path there. (c) is a hand-kept contract
- **how (b) picks a variant**: the `@oven` packages are siblings of `bun` under its realpath (`.pnpm/bun@1.3.5/node_modules/@oven/*`, or hoisted `node_modules/@oven/*`). try `bun.exe` first (bun's own choice, when its postinstall ran); else each installed linux-x64 variant in bun's order — glibc before musl via `ldd --version`, avx2 before baseline via `/proc/cpuinfo` — and accept the first that answers `--version` with the pin; else jit
- **rework**: clean — one function in `bin/run.bun`
- **confidence**: 70% — a `--version` probe adds a process per call; execution must measure it, or cache the resolved path
- **where**: `bin/run.bun`
- **verdict**: —
