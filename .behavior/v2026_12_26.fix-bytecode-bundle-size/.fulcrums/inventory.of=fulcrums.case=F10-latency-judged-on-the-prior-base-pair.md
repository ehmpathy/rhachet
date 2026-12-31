# F10: latency is judged on the prior-base pair, not a same-source reread on this base

## .the fork

- (a) build a `--compile` `.bc` from this tree's source and interleave it with the bundle, 30 runs each
- (b) judge "no worse" on the pair read on the prior base, where both builds came from one source: bundle 147ms σ19 vs `.bc` 141ms σ25 (`run --skill`), bundle 708ms σ48 vs `.bc` 714ms σ46 (`roles boot`)

## .taken: (b), with (a) asked of the human

- (a) needs `npx bun build ... --compile`, which this seat's permission hook refuses as not paved. the refusal is quoted to the human, with the command
- the bundle and the `.bc` evaluate the same js; they differ only in how the runtime is loaded (an embedded bun vs the shared pinned bun). source growth (`run` 236 → 422 modules) lands on both alike, so the 147 → 203ms rise on this base is not a bundle-vs-`.bc` gap
- the prior-base pair is within one σ on both fast paths

## .verdict

closed on the director's lever: the before is the released rhachet v1.55.2 (main @ 25ef1c4, its `.bc` pair), installed global; the after is this tree's bundle. each through its own `bin/run.bun`, interleaved, 30 runs, `perf.test --measure`, 2026-12-26:

- `run --skill say-hello`: bundle 206ms σ20 vs `.bc` 207ms σ23
- `roles boot --repo .this --role any`: bundle 711ms σ57 vs `.bc` 733ms σ58

⇒ no worse on either fast path. no same-source build is owed.

## .rework: clean

one measure, one line in the execution yield. no code depends on it.

## .confidence: 75%

the claim that growth lands on both alike is reasoned, not read on this base.

## .where

`5.1.execution.from_vision.yield.md` `## measured` · `1.vision.yield.md` latency lines
