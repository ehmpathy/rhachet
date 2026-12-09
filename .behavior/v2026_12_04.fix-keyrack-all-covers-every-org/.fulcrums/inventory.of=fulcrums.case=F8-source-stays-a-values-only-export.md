# F8 — `source` stays a values-only export; the served slug is read from `keyrack get`

- **the fork**: a reviewer asks that `source --strict` emit one stderr line that names the `@all` slug
  that served each org demand, so a spend on another owner's key is never silent on the path #439 uses
- **taken**: no. `source` is a contract of values: stdout is a shell export, stderr is asserted empty so
  a caller's `$(...)` and a jest setup read a clean stream. the served slug is one `keyrack get` away,
  which already names it. the vision's "never silent" claim is narrowed to `get`, so no claim exceeds
  the behavior
- **rework**: clean — one stderr line and its snapshot, local to the source emitter; no caller depends
  on the absent line
- **confidence**: 70% — a human could rule that a cost shift deserves a line; the contract for a
  quiet stderr is the reason it stays out
- **where**: `src/domain.operations/keyrack/sourceAllKeysIntoEnv.ts`, `1.vision.yield.md` (pit of success)
- **verdict**: —
