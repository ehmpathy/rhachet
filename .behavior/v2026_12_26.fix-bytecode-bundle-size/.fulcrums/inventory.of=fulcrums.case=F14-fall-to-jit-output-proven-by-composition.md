# F14: the fall-to-jit output is proven by two tests together, not by one real fall

## .the fork

- (a) one cell that falls through `bin/run.bun` to the real `bin/run.jit` and compares its stdout to the bundle's
- (b) two proofs that compose: `run.dispatch` `[t2]`, `[t3]`, `[t4]`, `[t9]` prove which path `bin/run.bun` execs (jit stubbed); `run.bundle.parity` proves the real jit prints the same bytes and stderr as the bundle, on four cells

## .taken: (b)

- `bin/run.bun` only picks an exec target; past the `exec`, the jit process is the same one `run.bundle.parity` runs, with the same args
- (a) needs a hermetic layout with the whole `dist/` and its `node_modules` beside it, or a layout in this repo that the dispatcher would then not treat as absent

## .rework: clean

one more acceptance cell; no code changes.

## .confidence: 85%

the composition is sound as long as `bin/run.bun` passes `"$@"` unchanged to jit, which `[t5]` and the parity cells read.

## .where

`blackbox/cli/run.dispatch.acceptance.test.ts` · `blackbox/cli/run.bundle.parity.acceptance.test.ts`

## .verdict

best-guessed.
