# F16 — a test that pinned the old miss follows the wish, with its proof named

- **the fork**: four extant tests pinned the probe list as two shots, a fallback to itself as a wasted
  read, the sweep notice as "empty by construction", and the bulk unlock of an `aws.params` entry as an
  `absent` line beside the `@all` entry. this fix edits each. a reviewer reads each edit as a changed
  criterion
- **taken**: each test proved an implementation contract the wish replaces. #913 and #916 ask that an
  `@all.<env>.<KEY>` key cover an `<org>.<env>.<KEY>` demand, and the director decided `@all.all` is the
  fourth and last shot (F1). the four edits, each with its proof named:
  - probe slugs and probe addresses: glue. the list is the contract this change extends, so the shot
    counts follow it; the reach-isolation clamps stay and now cover the `@all` twins
  - the notice: the old cause ("empty by construction") became false once an `@all` key answers a
    demand, so the text names the cause that is true now. its stdout guard stays
  - the `aws.params` snapshot: the `absent` line names a per-org copy the host does not need, because the
    `@all` entry covers the demand. the key's real fault, `errored 💥`, stays. the test file is
    unchanged because its two explicit asserts remain true
  - `decideIsKeySlugEqual`: additive; the one deleted pointer note is restored
- **rework**: clean — revert the edits and the probe list, which undoes the fix
- **confidence**: 75% — the wish and the decision name the outcome; the contracts replaced are glue
- **where**: `src/domain.operations/keyrack/reach/getAllKeyrackProbeSlugs.test.ts`,
  `getAllKeyrackProbeAddresses.test.ts`, `emitKeyrackEmptyMachineWideSweepNotice.test.ts`,
  `blackbox/cli/__snapshots__/keyrack.machine-wide-skips-manifest.acceptance.test.ts.snap`,
  `blackbox/cli/__snapshots__/keyrack.vault.awsParams.acceptance.test.ts.snap`
- **verdict**: —
