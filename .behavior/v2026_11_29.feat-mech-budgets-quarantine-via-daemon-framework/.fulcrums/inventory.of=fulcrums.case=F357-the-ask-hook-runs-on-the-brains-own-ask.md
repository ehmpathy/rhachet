---
rework: clean
revoke: two-way
---

# F357 — the ask hook runs on the brain's own ask

- **fork**: only the stitched `ask` ran a config's `onInvokeAskInput` hook, and that path is gone. (a) the hook goes with it; (b) the brain's own `ask` runs it
- **taken**: (b)
- **why**: a config that declares the hook still loads, so with (a) it would be dropped with no word
- **what it costs**: a config whose hook never ran on a brain's ask has it run there now
- **seen beside it, left alone**: a config's `onInvokeActInput` is read by no one, on main too
- **confidence**: 88%. no role published here declares either hook, so no one can be asked which they meant
- **where**: `src/contract/cli/invokeAsk.ts`
- **verdict**: null
