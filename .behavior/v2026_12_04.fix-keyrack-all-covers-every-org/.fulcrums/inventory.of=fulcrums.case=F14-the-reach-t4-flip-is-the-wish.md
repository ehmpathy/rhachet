# F14 — the reach [t4] flip is the wish, not a weakened test

- **the fork**: `keyrack.reach.machine-wide.acceptance.test.ts` [t4] pinned a bare org `get` at a reach
  as a miss (non-zero exit, no secret). this fix flips it to exit 0 with the `@all` secret at that
  reach. a reviewer reads the flip as a test bent to pass
- **taken**: the flip is the requirement. #913 and #916 ask that an `@all.<env>.<KEY>` key cover an
  `<org>.<env>.<KEY>` demand for every org, and a bare org read at a reach is such a demand. the old
  assertion pinned the pre-fix miss that the issue calls the defect. the reach isolation the old case
  guarded still stands, and the new case pins it: the secret is the ahction reach, never the ahbode
  one, and `getAllKeyrackProbeAddresses.test.ts` [case2] clamps that the reach crosses to every shot
- **rework**: clean — revert the assertion pair and the probe list, which undoes the fix itself
- **confidence**: 80% — the director and the issue name the outcome; the old test comment said the miss
  was flagged for the council, and this fulcrum is that flag answered
- **where**: `blackbox/cli/keyrack.reach.machine-wide.acceptance.test.ts`,
  `src/domain.operations/keyrack/reach/getAllKeyrackProbeSlugs.test.ts`
- **verdict**: —
