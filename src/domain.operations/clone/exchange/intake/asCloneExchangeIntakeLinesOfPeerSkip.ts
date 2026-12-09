/**
 * .what = the stderr lines that name a stop which skipped its intake, since a peer stop of the clone owns it
 */
export const asCloneExchangeIntakeLinesOfPeerSkip = (): string[] => [
  '🪝 hooks.dispatch · Stop · intake capture skipped',
  '   ├─ cause = a peer stop of this clone is at its intake',
  '   └─ fix = none needed; the next stop reads what this one skipped',
];
