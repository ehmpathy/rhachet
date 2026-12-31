# F08: no decoy PATH bun cell

- **the fork**: (a) rely on construction: `bin/run.bun` names the bun by path under `node_modules`, never via `PATH` · (b) add a `run.dispatch` cell with a decoy `bun` first on `PATH`
- **taken**: (a)
- **why**: the dispatcher's only exec targets are `$BUN_DIR/bin/bun.exe`, an `@oven` variant path, and `run.jit`; no line looks up `bun` by name, so a decoy on `PATH` has no code path to reach. a test of an absent lookup guards against a line someone might add, which review of that line would catch
- **rework**: clean — one cell in `[case4]` with a stub `bun` on `PATH`
- **confidence**: 75% — the cell is cheap, and a future edit that adds `command -v bun` would pass every other test
- **where**: `bin/run.bun` `set_bun_binary`, `blackbox/cli/run.dispatch.acceptance.test.ts` `[case4]`
- **verdict**: —
