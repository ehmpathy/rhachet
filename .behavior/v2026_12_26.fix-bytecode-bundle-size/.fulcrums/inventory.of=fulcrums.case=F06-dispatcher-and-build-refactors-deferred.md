# F06: dispatcher and build-check refactors deferred

- **the fork**: (a) ship the fix as is, and defer three decompositions to a followup · (b) take them in this pr: split `set_platform_variants` into a sourced file with an overridable `OSTYPE`, `HOSTTYPE` and cpuinfo path plus a table test per variant entry; move the two build checks to `scripts/build.bun.check.{before,after}.sh` and merge the two build scripts into one; merge `loadBrainTokenCounter` back into the lazy require site
- **taken**: (a)
- **why**: each is a reshape of code that now works and is proven: the dispatcher picks the variant this box needs (`run.bundle.parity` runs both real bundles on it), the build checks render as snapped, and the loader is one file, one operation (`rule.require.single-responsibility`), cited from one line. the variant-order test needs a hook into `bin/run.bun` that no caller uses yet; that is new surface in a size fix. the gap it closes, a wrong variant on musl, aarch64 or darwin, falls to jit or dies loud, never ships wrong output
- **also deferred**: the bundles inline the whole `package.json` (its `scripts` and `devDependencies` too). the `.bc` bundled the same entry graph, so this predates the change; a narrow import of `version` alone is a reshape of the read site, caught in the same dream
- **rework**: clean — each refactor touches one file and its test, and no later work builds on the current shape
- **confidence**: 80% — the variant-order test has real value on boxes ci does not run; it is caught as a dream so it is not lost
- **where**: `bin/run.bun`, `package.json` scripts, `src/domain.operations/brainCost/loadBrainTokenCounter.ts`; dream `.dream/v2026_12_26.refactor.dispatcher-variant-table-and-build-check-scripts.md`
- **verdict**: —
