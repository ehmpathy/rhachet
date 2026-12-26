# F03: two bundles, not one

- **the fork**: (a) keep `run` and `roles` as two bytecode bundles · (b) one combined entry that dispatches on argv
- **taken**: (a)
- **why**: (a) sums to ~15.7M, under the 20M bar, and keeps each fast path's eval graph as narrow as today (`run` = 236 modules, not `roles`' 538). (b) saves at most ~3.5M at the risk of a wider eval graph for `run --skill`
- **rework**: clean — one entry file and one build line
- **confidence**: 90%
- **where**: `package.json` build scripts; `bin/run.bun`
- **verdict**: —
