# inventory.of=fulcrums

| case | title | rework | status | confidence |
|---|---|---|---|---|
| `case=F01-bun-as-a-runtime-dependency` | `bun` moves to `dependencies`, pinned exact | clean | superseded by F11 on placement; the exact pin stands | 85% |
| `case=F02-bun-resolve-when-postinstall-blocked` | reach the `@oven` sibling where pnpm blocked bun's postinstall; jit only as floor | clean | best-guessed (b), owes a cost measure in execution | 70% |
| `case=F03-two-bundles-not-one` | keep two bundles, not one combined entry | clean | best-guessed | 90% |
| `case=F04-silent-fall-to-jit` | the fall to `run.jit` prints naught | clean | best-guessed | 80% |
| `case=F05-decode-friction-outside-the-change` | dispute three decode-friction blockers in files outside the change | clean | best-guessed | 95% |
| `case=F06-dispatcher-and-build-refactors-deferred` | defer the variant-table split, the build-check scripts, and the loader merge | clean | best-guessed | 80% |
| `case=F07-check-after-reads-the-bytecode-only` | `check:after` tests each `.jsc`, not each `.js` | clean | best-guessed | 85% |
| `case=F08-no-decoy-path-bun-cell` | no decoy `PATH` bun cell; the dispatcher never looks bun up by name | clean | reversed: the cell is cheap, so `run.dispatch` `[t9]` now asserts a decoy PATH bun never runs | 75% |
| `case=F09-no-bun-version-stamp` | no bun-version stamp beside the bundles; the exact pin and the build check guard the version | clean | best-guessed | 80% |
| `case=F10-latency-judged-on-the-prior-base-pair` | judge "no worse" on the prior-base pair; a same-source reread on this base is asked of the human | clean | closed: v1.55.2 `.bc` vs bundle, 207 vs 206ms and 733 vs 711ms | 75% |
| `case=F11-bun-as-an-optional-dependency` | `bun` moves to `optionalDependencies`, so a failed postinstall never fails a consumer's install | clean | ruled (b): with bun absent, rhx runs on jit (`[t3]`, parity) | 85% |
| `case=F12-the-20m-bar-reads-as-the-bytecode-delta` | "under about 20M" reads as the bytecode delta; the whole package (~50.6MB) is stated beside it | clean | ruled from the wish text: a release adds ~19.6MiB (bundles + 4.5K of `dist/`) | 70% |
| `case=F13-no-atomic-swap-for-the-bundle-build` | the bundle build writes in place; the swap rides F06's one build command | clean | best-guessed | 80% |
| `case=F14-fall-to-jit-output-proven-by-composition` | the fall-to-jit output is proven by the dispatch path cells plus jit parity, not one real fall | clean | best-guessed | 85% |
| `case=F15-no-installed-tarball-test` | no test installs the packed tarball; hand-built layouts and the packlist checks cover it | clean | best-guessed | 75% |
| `case=F16-no-snapshot-of-bundle-bytes` | no per-file byte snapshot; the 20MiB bar names each file's bytes on a fail | clean | best-guessed | 80% |
| `case=F17-tokenizer-frame-keeps-the-shared-error-render` | the `js-tiktoken` absent frame keeps the cli's shared error render; only its words are fixed | clean | best-guessed | 85% |
| `case=F18-an-empty-concern-names-no-defect` | dispute a reviewer concern whose body is a placeholder; no change could answer it | clean | best-guessed | 90% |
| `case=F19-the-release-packlist-step-stays-inline` | the release `verify packlist` step stays inline; its move to a tested file is a dream | clean | best-guessed | 85% |
