# F12 — the cli and sdk twins keep their own fixture ops

- **the fork**: a reviewer asks to lift `genRepoThatDemandsKey` and `setKeyIntoVault` into one shared
  fixture op, since both twins define them
- **taken**: keep two. the cli twin builds on the `with-keyrack-manifest` fixture of
  `genTestTempRepo`; the sdk twin builds a git repo of its own whose `keyrack.source()` child reads
  the manifest at the repo root. the shapes differ by what each surface needs, and a shared op
  would branch on the surface, which is a worse seam than two short copies
- **rework**: clean — lift the common body into `blackbox/.test/infra/` and import it from both twins
- **confidence**: 60% — the manifest body and the `keyrack set` argv are identical, and a drift in
  either would split the twins
- **where**: `blackbox/cli/keyrack.all-covers-every-org.acceptance.test.ts`,
  `blackbox/sdk/keyrack.all-covers-every-org.acceptance.test.ts`
- **verdict**: —
