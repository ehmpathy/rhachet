# F11 — a contract this fix leaves untouched is not re-proved at the cli grain

- **the fork**: a reviewer lists inventory cells with no cli snapshot: the `asked for twice` refusal,
  `source --org <member>`, an expired exact grant beside a live `@all`, an ambient env var, the
  other-org leak at the sdk grain, a `get` render with both keys, and `list`/`status` under `--org`
- **taken**: keep them at the grain that proves them. `asked for twice` is the extant
  `assertKeyrackExportNamesDistinct` contract and this fix adds no path to it; the other-org leak is
  clamped by the probe-list unit tests (an `@all` shot swaps the org segment alone); `list` and
  `status` read the plain filter, unchanged. each added cli case costs about 30s of the acceptance
  tier and proves what a unit clamp already proves
- **rework**: clean — each cell is an added `given` in the acceptance files, with no change to code
- **confidence**: 65% — a reviewer who wants the security-adjacent leak guarantee at blackbox grain
  has a point, and the seed cost is the only bar
- **where**: `blackbox/cli/keyrack.all-covers-every-org.acceptance.test.ts`,
  `blackbox/sdk/keyrack.all-covers-every-org.acceptance.test.ts`
- **verdict**: —
